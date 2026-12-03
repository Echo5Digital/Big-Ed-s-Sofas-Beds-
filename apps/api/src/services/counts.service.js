const { prisma } = require("@big-eds/database");
const { ConflictError, NotFoundError } = require("../lib/errors");
const inventoryService = require("./inventory.service");

// Shared with GET /counts and GET /counts/:id (inventory.routes.js) so the
// admin detail page gets the same shape (location, submittedBy/approvedBy,
// each line's variant/sku/product name) back from every endpoint that
// returns a Count — submitting or deciding one must never hand the client a
// thinner shape than a plain GET would.
const COUNT_DETAIL_INCLUDE = {
  location: true,
  lines: { include: { variant: { select: { sku: true, name: true, product: { select: { name: true } } } } } },
  submittedBy: { select: { firstName: true, lastName: true } },
  approvedBy: { select: { firstName: true, lastName: true } },
};

// Extracted from POST /counts/:id/submit and POST /counts/:id/approve
// (inventory.routes.js) so this logic can be covered by a direct unit test
// (see counts.service.test.js) the same way purchasing.service.js's
// receivePurchaseOrder is tested, rather than only reachable through a full
// HTTP request or a hand-copied mirror of the route body.

// Computes/stores counted quantities and discrepancies and moves the count
// to PENDING_APPROVAL — deliberately does NOT touch StockBalance. Applying
// the discrepancy adjustments now requires a separate manager approval
// (see approveCount below); this split is what makes "require manager
// approval for adjustments" real instead of a submit-and-it's-already-live
// operation.
async function submitCount({ countId, lines, submittedById }) {
  return prisma.$transaction(async (tx) => {
    // Re-fetch inside the transaction (not reused from an earlier findUnique
    // outside it) so a retried/duplicate submit of the same count sees the
    // PENDING_APPROVAL/COMPLETED status set by a prior call and is rejected
    // instead of recomputing every discrepancy again.
    const count = await tx.count.findUnique({ where: { id: countId }, include: { lines: true } });
    if (!count) throw new NotFoundError("Count not found");
    if (count.status !== "OPEN") {
      throw new ConflictError("This count has already been submitted", { status: count.status });
    }

    for (const submitted of lines) {
      const line = count.lines.find((l) => l.id === submitted.lineId);
      if (!line) continue;

      const discrepancy = submitted.countedQty - line.expectedQty;
      await tx.countLine.update({
        where: { id: line.id },
        data: { countedQty: submitted.countedQty, discrepancy },
      });
    }

    const updated = await tx.count.update({
      where: { id: count.id },
      data: { status: "PENDING_APPROVAL", submittedById, submittedAt: new Date() },
      include: COUNT_DETAIL_INCLUDE,
    });

    await tx.auditLog.create({
      data: {
        userId: submittedById,
        action: "inventory.count.submit",
        entityType: "Count",
        entityId: count.id,
        metadata: { locationId: count.locationId, lines },
      },
    });

    return updated;
  });
}

// Manager-gated decision on a PENDING_APPROVAL count. Approving applies
// every non-zero discrepancy to StockBalance atomically; rejecting leaves
// stock untouched and sends the count back to OPEN so counted quantities
// can be re-entered (e.g. after a recount), recording why.
async function approveCount({ countId, approve, rejectionReason, decidedById }) {
  return prisma.$transaction(async (tx) => {
    const count = await tx.count.findUnique({ where: { id: countId }, include: { lines: true } });
    if (!count) throw new NotFoundError("Count not found");
    if (count.status !== "PENDING_APPROVAL") {
      throw new ConflictError("This count is not awaiting approval", { status: count.status });
    }

    if (!approve) {
      const rejected = await tx.count.update({
        where: { id: count.id },
        data: {
          status: "OPEN",
          rejectionReason,
          approvedById: null,
          approvedAt: null,
        },
        include: COUNT_DETAIL_INCLUDE,
      });

      await tx.auditLog.create({
        data: {
          userId: decidedById,
          action: "inventory.count.reject",
          entityType: "Count",
          entityId: count.id,
          reasonCode: rejectionReason,
        },
      });

      return rejected;
    }

    const appliedMovements = [];
    for (const line of count.lines) {
      if (line.countedQty == null || !line.discrepancy) continue;

      const type = line.discrepancy > 0 ? "ADJUSTMENT_INCREASE" : "ADJUSTMENT_DECREASE";
      const quantity = Math.abs(line.discrepancy);

      // getOrCreateBalance takes a row-level SELECT ... FOR UPDATE lock
      // before this transaction mutates onHand — the same protection
      // adjustStock() uses elsewhere, needed here because a concurrent
      // manual adjustment or another count's approval could otherwise race
      // with this read-then-write.
      const balance = await inventoryService.getOrCreateBalance(tx, line.variantId, count.locationId);
      const nextOnHand = type === "ADJUSTMENT_INCREASE" ? balance.onHand + quantity : balance.onHand - quantity;

      await tx.stockBalance.update({
        where: { id: balance.id },
        data: { onHand: nextOnHand },
      });

      const movement = await tx.stockMovement.create({
        data: {
          variantId: line.variantId,
          locationId: count.locationId,
          type,
          quantity,
          reasonCode: "cycle_count_discrepancy",
          referenceType: "Count",
          referenceId: count.id,
          performedById: decidedById,
        },
      });
      appliedMovements.push(movement.id);
    }

    const approved = await tx.count.update({
      where: { id: count.id },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        approvedById: decidedById,
        approvedAt: new Date(),
        rejectionReason: null,
      },
      include: COUNT_DETAIL_INCLUDE,
    });

    await tx.auditLog.create({
      data: {
        userId: decidedById,
        action: "inventory.count.approve",
        entityType: "Count",
        entityId: count.id,
        metadata: { locationId: count.locationId, appliedMovementIds: appliedMovements },
      },
    });

    return approved;
  });
}

module.exports = { submitCount, approveCount, COUNT_DETAIL_INCLUDE };
