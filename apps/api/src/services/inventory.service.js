const { prisma } = require("@big-eds/database");
const { RESERVATION_TTL_MINUTES } = require("@big-eds/config");
const { ConflictError, NotFoundError } = require("../lib/errors");

// All mutating stock operations run inside a single Prisma transaction and
// take a row-level lock (SELECT ... FOR UPDATE) on the balance row before
// checking availability, so concurrent requests for the same row block on
// the lock instead of both reading a stale snapshot and both passing the
// availability check. This is what prevents the "last unit sold twice"
// failure the kickoff plan calls out explicitly — a plain findUnique here
// (without FOR UPDATE) would let two concurrent transactions both read
// reserved=0, both pass the check, and both commit their increment.

async function getOrCreateBalance(tx, variantId, locationId) {
  const [existing] = await tx.$queryRaw`
    SELECT * FROM "StockBalance"
    WHERE "variantId" = ${variantId} AND "locationId" = ${locationId}
    FOR UPDATE
  `;
  if (existing) return existing;
  // Row doesn't exist yet — create it, then lock it so a concurrent
  // first-reservation race still serializes correctly.
  await tx.stockBalance.create({ data: { variantId, locationId } });
  const [created] = await tx.$queryRaw`
    SELECT * FROM "StockBalance"
    WHERE "variantId" = ${variantId} AND "locationId" = ${locationId}
    FOR UPDATE
  `;
  return created;
}

function availableToSell(balance) {
  return balance.onHand - balance.reserved - balance.quarantined - (balance.floorHold ?? 0);
}

async function adjustStock({ variantId, locationId, type, quantity, reasonCode, performedById }) {
  return prisma.$transaction(async (tx) => {
    const balance = await getOrCreateBalance(tx, variantId, locationId);

    const delta = type === "ADJUSTMENT_INCREASE" ? quantity : -quantity;
    const nextOnHand = balance.onHand + delta;

    if (nextOnHand < 0) {
      throw new ConflictError("Adjustment would result in negative on-hand stock", {
        currentOnHand: balance.onHand,
        requestedDelta: delta,
      });
    }

    await tx.stockBalance.update({
      where: { id: balance.id },
      data: { onHand: nextOnHand },
    });

    const movement = await tx.stockMovement.create({
      data: {
        variantId,
        locationId,
        type,
        quantity,
        reasonCode,
        referenceType: "ManualAdjustment",
        performedById,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: performedById,
        action: "inventory.adjust",
        entityType: "StockMovement",
        entityId: movement.id,
        reasonCode,
        metadata: { variantId, locationId, type, quantity },
      },
    });

    return movement;
  });
}

// Adds a returned quantity back to sellable on-hand stock — used by POS
// returns when the condition is SELLABLE. Distinct from adjustStock (which
// is for manual inventory corrections, tagged ManualAdjustment/
// inventory.adjust) since a sellable return is neither: it writes
// RETURN_RESTOCK, already defined on StockMovementType for exactly this,
// referencing the ReturnLine that caused it rather than a manual adjustment.
async function restockFromReturn({ variantId, locationId, quantity, reasonCode, referenceId, performedById }) {
  return prisma.$transaction(async (tx) => {
    const balance = await getOrCreateBalance(tx, variantId, locationId);

    await tx.stockBalance.update({
      where: { id: balance.id },
      data: { onHand: { increment: quantity } },
    });

    const movement = await tx.stockMovement.create({
      data: {
        variantId,
        locationId,
        type: "RETURN_RESTOCK",
        quantity,
        reasonCode,
        referenceType: "ReturnLine",
        referenceId,
        performedById,
      },
    });

    return movement;
  });
}

// Returns a quantity to quarantine rather than available on-hand stock —
// used by POS returns when the condition is DAMAGED/QUARANTINED/
// REQUIRES_INSPECTION, so a damaged return never silently becomes sellable.
// Mirrors restockFromReturn's transaction pattern exactly, just incrementing
// quarantined instead of onHand and writing RETURN_QUARANTINE instead of
// RETURN_RESTOCK.
async function quarantineStock({ variantId, locationId, quantity, reasonCode, referenceId, performedById }) {
  return prisma.$transaction(async (tx) => {
    const balance = await getOrCreateBalance(tx, variantId, locationId);

    await tx.stockBalance.update({
      where: { id: balance.id },
      data: { quarantined: { increment: quantity } },
    });

    const movement = await tx.stockMovement.create({
      data: {
        variantId,
        locationId,
        type: "RETURN_QUARANTINE",
        quantity,
        reasonCode,
        referenceType: "ReturnLine",
        referenceId,
        performedById,
      },
    });

    return movement;
  });
}

// Holds a quantity back from sale for showroom display (e.g. the one floor
// model) — distinct from quarantine: the unit is in perfectly sellable
// condition, it's just not released for sale yet. Requires it currently be
// available to sell (can't floor-hold a unit that's already reserved/
// quarantined/held), same guard reserveStock/transferStock use.
async function holdForFloorDisplay({ variantId, locationId, quantity, reasonCode, performedById }) {
  return prisma.$transaction(async (tx) => {
    const balance = await getOrCreateBalance(tx, variantId, locationId);

    if (availableToSell(balance) < quantity) {
      throw new ConflictError("Insufficient stock available to floor-hold", {
        availableToSell: availableToSell(balance),
        requested: quantity,
      });
    }

    await tx.stockBalance.update({
      where: { id: balance.id },
      data: { floorHold: { increment: quantity } },
    });

    return tx.stockMovement.create({
      data: {
        variantId,
        locationId,
        type: "FLOOR_HOLD",
        quantity,
        reasonCode,
        referenceType: "ManualFloorHold",
        performedById,
      },
    });
  });
}

// Releases a previously floor-held quantity back to general sellable stock.
async function releaseFloorHold({ variantId, locationId, quantity, reasonCode, performedById }) {
  return prisma.$transaction(async (tx) => {
    const balance = await getOrCreateBalance(tx, variantId, locationId);

    if (balance.floorHold < quantity) {
      throw new ConflictError("Floor-held quantity is less than the requested release", {
        floorHold: balance.floorHold,
        requested: quantity,
      });
    }

    await tx.stockBalance.update({
      where: { id: balance.id },
      data: { floorHold: { decrement: quantity } },
    });

    return tx.stockMovement.create({
      data: {
        variantId,
        locationId,
        type: "FLOOR_HOLD_RELEASE",
        quantity,
        reasonCode,
        referenceType: "ManualFloorHold",
        performedById,
      },
    });
  });
}

// Starts a transfer: decrements the source location's onHand immediately
// (the stock has physically left) and creates the Transfer as IN_TRANSIT —
// it does NOT touch the destination's onHand yet. This is the real "in
// transit" state the schema's TransferStatus enum already defined but no
// code path ever used (transferStock used to move stock between locations
// instantly in one step, which is correct for an instant same-building
// adjustment but not for a transfer that actually takes travel time, during
// which the quantity is truly nowhere's available-to-sell count — not the
// source's, not yet the destination's). completeTransfer below is the
// second step that lands it at the destination.
async function initiateTransfer({ variantId, fromLocationId, toLocationId, quantity, notes, performedById }) {
  if (fromLocationId === toLocationId) {
    throw new ConflictError("Source and destination locations must differ");
  }

  return prisma.$transaction(async (tx) => {
    const fromBalance = await getOrCreateBalance(tx, variantId, fromLocationId);

    if (availableToSell(fromBalance) < quantity) {
      throw new ConflictError("Insufficient available stock at source location", {
        availableToSell: availableToSell(fromBalance),
        requested: quantity,
      });
    }

    await tx.stockBalance.update({
      where: { id: fromBalance.id },
      data: { onHand: { decrement: quantity } },
    });

    const transfer = await tx.transfer.create({
      data: {
        variantId,
        fromLocationId,
        toLocationId,
        quantity,
        status: "IN_TRANSIT",
        notes,
      },
    });

    await tx.stockMovement.create({
      data: {
        variantId,
        locationId: fromLocationId,
        type: "TRANSFER_OUT",
        quantity,
        referenceType: "Transfer",
        referenceId: transfer.id,
        performedById,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: performedById,
        action: "inventory.transfer.initiate",
        entityType: "Transfer",
        entityId: transfer.id,
        metadata: { variantId, fromLocationId, toLocationId, quantity },
      },
    });

    return transfer;
  });
}

// Lands an IN_TRANSIT transfer at its destination: increments the
// destination's onHand and marks the transfer COMPLETED. The source side
// was already decremented at initiateTransfer time, so this never touches
// the source balance.
async function completeTransfer({ transferId, performedById }) {
  return prisma.$transaction(async (tx) => {
    const transfer = await tx.transfer.findUnique({ where: { id: transferId } });
    if (!transfer) throw new NotFoundError("Transfer not found");
    if (transfer.status !== "IN_TRANSIT") {
      throw new ConflictError(`Cannot complete a transfer in status ${transfer.status}`);
    }

    const toBalance = await getOrCreateBalance(tx, transfer.variantId, transfer.toLocationId);
    await tx.stockBalance.update({
      where: { id: toBalance.id },
      data: { onHand: { increment: transfer.quantity } },
    });

    const updated = await tx.transfer.update({
      where: { id: transfer.id },
      data: { status: "COMPLETED", completedAt: new Date() },
    });

    await tx.stockMovement.create({
      data: {
        variantId: transfer.variantId,
        locationId: transfer.toLocationId,
        type: "TRANSFER_IN",
        quantity: transfer.quantity,
        referenceType: "Transfer",
        referenceId: transfer.id,
        performedById,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: performedById,
        action: "inventory.transfer.complete",
        entityType: "Transfer",
        entityId: transfer.id,
        metadata: {
          variantId: transfer.variantId,
          fromLocationId: transfer.fromLocationId,
          toLocationId: transfer.toLocationId,
          quantity: transfer.quantity,
        },
      },
    });

    return updated;
  });
}

// Cancels an IN_TRANSIT transfer and restores the source location's onHand
// — e.g. the shipment never left, or was recalled before arrival. A
// COMPLETED transfer can't be canceled this way (its stock already landed
// at the destination — a wrong completion is a correction via the normal
// transfer/adjust tools, not a cancel).
async function cancelTransfer({ transferId, performedById }) {
  return prisma.$transaction(async (tx) => {
    const transfer = await tx.transfer.findUnique({ where: { id: transferId } });
    if (!transfer) throw new NotFoundError("Transfer not found");
    if (transfer.status !== "IN_TRANSIT") {
      throw new ConflictError(`Cannot cancel a transfer in status ${transfer.status}`);
    }

    const fromBalance = await getOrCreateBalance(tx, transfer.variantId, transfer.fromLocationId);
    await tx.stockBalance.update({
      where: { id: fromBalance.id },
      data: { onHand: { increment: transfer.quantity } },
    });

    const updated = await tx.transfer.update({
      where: { id: transfer.id },
      data: { status: "CANCELED" },
    });

    await tx.stockMovement.create({
      data: {
        variantId: transfer.variantId,
        locationId: transfer.fromLocationId,
        type: "ADJUSTMENT_INCREASE",
        quantity: transfer.quantity,
        reasonCode: "transfer_canceled",
        referenceType: "Transfer",
        referenceId: transfer.id,
        performedById,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: performedById,
        action: "inventory.transfer.cancel",
        entityType: "Transfer",
        entityId: transfer.id,
        metadata: { variantId: transfer.variantId, fromLocationId: transfer.fromLocationId, quantity: transfer.quantity },
      },
    });

    return updated;
  });
}

// Reserves stock for an order (online checkout hold or POS deposit). Throws
// ConflictError if available-to-sell can't cover the request and
// allowBackorder isn't set — caller is responsible for surfacing that as an
// out-of-stock condition rather than silently overselling.
//
// allowBackorder (opt-in, only passed by online checkout — see
// orders.routes.js) changes the shortfall case: instead of throwing, it
// reserves whatever IS actually available (a real Reservation, same as
// always) and records the remainder as a BackorderAllocation — a purely
// internal fulfillment record, never a second reservation against stock
// that doesn't exist. StockBalance.reserved is never incremented for the
// backordered quantity, preserving the invariant that reserved can never
// exceed onHand. The order itself confirms exactly like a fully in-stock
// order (see checkout's caller) — customers see no difference; staff see
// the gap via GET /inventory/backorders. See purchasing.service.js's
// receivePurchaseOrder for how a BackorderAllocation later gets filled.
async function reserveStock({
  variantId,
  locationId,
  quantity,
  orderId,
  ttlMinutes = RESERVATION_TTL_MINUTES,
  allowBackorder = false,
}) {
  return prisma.$transaction(async (tx) => {
    const balance = await getOrCreateBalance(tx, variantId, locationId);
    const available = availableToSell(balance);

    if (available < quantity && !allowBackorder) {
      throw new ConflictError("Insufficient stock available to reserve", {
        availableToSell: available,
        requested: quantity,
      });
    }

    const reservedQty = allowBackorder ? Math.max(0, Math.min(quantity, available)) : quantity;
    const backorderedQty = quantity - reservedQty;

    let reservation = null;
    if (reservedQty > 0) {
      await tx.stockBalance.update({
        where: { id: balance.id },
        data: { reserved: { increment: reservedQty } },
      });

      const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
      reservation = await tx.reservation.create({
        data: { variantId, locationId, quantity: reservedQty, orderId, expiresAt, status: "ACTIVE" },
      });
    }

    let backorder = null;
    if (backorderedQty > 0) {
      backorder = await tx.backorderAllocation.create({
        data: { variantId, locationId, orderId, quantity: backorderedQty, status: "WAITING" },
      });
    }

    return { reservation, backorder };
  });
}

async function releaseReservation(reservationId) {
  return prisma.$transaction(async (tx) => {
    const reservation = await tx.reservation.findUnique({ where: { id: reservationId } });
    if (!reservation) throw new NotFoundError("Reservation not found");
    if (reservation.status !== "ACTIVE") return reservation;

    const balance = await getOrCreateBalance(tx, reservation.variantId, reservation.locationId);
    await tx.stockBalance.update({
      where: { id: balance.id },
      data: { reserved: { decrement: reservation.quantity } },
    });

    const updated = await tx.reservation.update({
      where: { id: reservationId },
      data: { status: "RELEASED" },
    });

    await tx.stockMovement.create({
      data: {
        variantId: reservation.variantId,
        locationId: reservation.locationId,
        type: "RESERVATION_RELEASE",
        quantity: reservation.quantity,
        referenceType: "Reservation",
        referenceId: reservation.id,
      },
    });

    return updated;
  });
}

// Converts an active reservation into a final sale: decrements onHand and
// reserved together in one transaction, so the reserved unit is never
// double-counted or left dangling.
async function convertReservationToSale(reservationId, { performedById, referenceId } = {}) {
  return prisma.$transaction(async (tx) => {
    const reservation = await tx.reservation.findUnique({ where: { id: reservationId } });
    if (!reservation) throw new NotFoundError("Reservation not found");
    if (reservation.status !== "ACTIVE") {
      throw new ConflictError(`Reservation is not active (status: ${reservation.status})`);
    }

    const balance = await getOrCreateBalance(tx, reservation.variantId, reservation.locationId);

    await tx.stockBalance.update({
      where: { id: balance.id },
      data: {
        onHand: { decrement: reservation.quantity },
        reserved: { decrement: reservation.quantity },
      },
    });

    const updated = await tx.reservation.update({
      where: { id: reservationId },
      data: { status: "CONVERTED" },
    });

    await tx.stockMovement.create({
      data: {
        variantId: reservation.variantId,
        locationId: reservation.locationId,
        type: "SALE",
        quantity: reservation.quantity,
        referenceType: "Order",
        referenceId: referenceId ?? reservation.orderId,
        performedById,
      },
    });

    return updated;
  });
}

// POS-only fast path: a cashier completes checkout in one motion, so there's
// no reason to split "reserve" and "convert" into two separately-committed
// transactions the way online checkout does (reserve at add-to-cart time,
// convert only once payment is confirmed, possibly minutes later via
// webhook — see routes/orders.routes.js and routes/webhooks.routes.js,
// which still call reserveStock/convertReservationToSale separately and
// must keep doing so). Here, both steps happen inside ONE transaction and
// ONE FOR UPDATE lock acquisition instead of two, which is the same
// cross-channel serialization guarantee reserveStock/convertReservationToSale
// provide individually — a concurrent online reservation for the same
// variant still blocks on the same StockBalance row lock — just without the
// extra round trip of committing an intermediate ACTIVE reservation that
// gets converted a few milliseconds later.
async function reserveAndConvertForSale({ variantId, locationId, quantity, orderId, performedById, referenceId }) {
  return prisma.$transaction(async (tx) => {
    const balance = await getOrCreateBalance(tx, variantId, locationId);

    if (availableToSell(balance) < quantity) {
      throw new ConflictError("Insufficient stock available to reserve", {
        availableToSell: availableToSell(balance),
        requested: quantity,
      });
    }

    await tx.stockBalance.update({
      where: { id: balance.id },
      data: { onHand: { decrement: quantity } },
    });

    const reservation = await tx.reservation.create({
      data: {
        variantId,
        locationId,
        quantity,
        orderId,
        expiresAt: new Date(),
        status: "CONVERTED",
      },
    });

    await tx.stockMovement.create({
      data: {
        variantId,
        locationId,
        type: "SALE",
        quantity,
        referenceType: "Order",
        referenceId: referenceId ?? orderId,
        performedById,
      },
    });

    return reservation;
  });
}

async function expireOneReservation(reservation) {
  return prisma.$transaction(async (tx) => {
    const balance = await getOrCreateBalance(tx, reservation.variantId, reservation.locationId);
    await tx.stockBalance.update({
      where: { id: balance.id },
      data: { reserved: { decrement: reservation.quantity } },
    });
    await tx.reservation.update({
      where: { id: reservation.id },
      data: { status: "EXPIRED" },
    });
    await tx.stockMovement.create({
      data: {
        variantId: reservation.variantId,
        locationId: reservation.locationId,
        type: "RESERVATION_RELEASE",
        quantity: reservation.quantity,
        referenceType: "Reservation",
        referenceId: reservation.id,
        reasonCode: "expired",
      },
    });
  });
}

// Fills WAITING BackorderAllocation rows for a (variant, location) pair,
// oldest-first, using up to `availableQty` units of onHand that was just
// received — called from WITHIN purchasing.service.js's receivePurchaseOrder
// transaction (takes `tx`, not a fresh prisma.$transaction, so a partial
// receipt and its backorder fill commit or roll back together). Each filled
// allocation decrements onHand directly (via the same onHand-only mechanic
// reserveAndConvertForSale uses — nothing was ever held in `reserved` for a
// backordered quantity, so there's nothing to convert, only a sale to
// record) and writes a SALE movement, since the order backing it is already
// paid per the online-checkout flow that created it (see reserveStock's
// allowBackorder path) — this is the moment that order's gap actually
// closes, not a new reservation waiting on a second confirmation step.
// Returns the quantity actually consumed, so the caller knows how much of
// `availableQty` is left to become general sellable stock.
async function allocateWaitingBackorders(tx, { variantId, locationId, availableQty, performedById }) {
  let remaining = availableQty;
  if (remaining <= 0) return 0;

  const waiting = await tx.backorderAllocation.findMany({
    where: { variantId, locationId, status: "WAITING" },
    orderBy: { createdAt: "asc" },
  });

  let consumed = 0;
  for (const allocation of waiting) {
    if (remaining <= 0) break;
    const fillQty = Math.min(remaining, allocation.quantity);

    const balance = await getOrCreateBalance(tx, variantId, locationId);
    await tx.stockBalance.update({
      where: { id: balance.id },
      data: { onHand: { decrement: fillQty } },
    });

    await tx.stockMovement.create({
      data: {
        variantId,
        locationId,
        type: "SALE",
        quantity: fillQty,
        referenceType: "Order",
        referenceId: allocation.orderId,
        performedById,
      },
    });

    if (fillQty >= allocation.quantity) {
      await tx.backorderAllocation.update({
        where: { id: allocation.id },
        data: { status: "ALLOCATED", allocatedAt: new Date() },
      });
    } else {
      // Partial fill: this allocation still owes (allocation.quantity -
      // fillQty) — split it into a new, smaller WAITING row for the
      // remainder rather than mutating this one's quantity, so the
      // ALLOCATED row's quantity always matches what was actually filled
      // (an audit trail of "was this one ever fully allocated at once"
      // that overwriting the original quantity would destroy).
      await tx.backorderAllocation.update({
        where: { id: allocation.id },
        data: { quantity: fillQty, status: "ALLOCATED", allocatedAt: new Date() },
      });
      await tx.backorderAllocation.create({
        data: {
          variantId,
          locationId,
          orderId: allocation.orderId,
          quantity: allocation.quantity - fillQty,
          status: "WAITING",
        },
      });
    }

    remaining -= fillQty;
    consumed += fillQty;
  }

  return consumed;
}

// Lazily expire reservations past their TTL. Called before any read that
// needs an accurate available-to-sell figure (catalog reads, PDP, checkout),
// so this runs on hot paths (every checkout, every admin inventory-balances
// load) and must never turn into an unbounded amount of serial work.
//
// Processed in bounded batches, each batch's reservations expired
// concurrently rather than one-at-a-time: two reservations for different
// variant/location pairs don't contend for the same StockBalance row, so
// there's no correctness reason to serialize them — only same-pair
// reservations ever share a row, and Postgres's FOR UPDATE lock in
// getOrCreateBalance already makes concurrent access to the same row safe
// (the second transaction simply waits), so running the batch with
// Promise.all is strictly a throughput improvement, not a correctness risk.
// Batching (rather than one findMany for everything) keeps a single call
// bounded even if stale reservations have piled up after an outage.
const EXPIRE_STALE_BATCH_SIZE = 200;

async function expireStaleReservations() {
  let totalExpired = 0;

  for (;;) {
    const stale = await prisma.reservation.findMany({
      where: { status: "ACTIVE", expiresAt: { lt: new Date() } },
      take: EXPIRE_STALE_BATCH_SIZE,
    });
    if (stale.length === 0) break;

    await Promise.all(stale.map(expireOneReservation));
    totalExpired += stale.length;

    if (stale.length < EXPIRE_STALE_BATCH_SIZE) break;
  }

  return totalExpired;
}

module.exports = {
  getOrCreateBalance,
  adjustStock,
  restockFromReturn,
  quarantineStock,
  holdForFloorDisplay,
  releaseFloorHold,
  initiateTransfer,
  completeTransfer,
  cancelTransfer,
  reserveStock,
  releaseReservation,
  convertReservationToSale,
  reserveAndConvertForSale,
  allocateWaitingBackorders,
  expireStaleReservations,
  availableToSell,
};
