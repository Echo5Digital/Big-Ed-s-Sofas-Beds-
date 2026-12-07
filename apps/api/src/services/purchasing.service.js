const { prisma } = require("@big-eds/database");
const { ConflictError, NotFoundError } = require("../lib/errors");
const inventoryService = require("./inventory.service");

// Extracted from POST /purchase-orders/:id/receive (purchasing.routes.js) so
// this transaction can be covered by a direct unit test (see
// purchasing.service.test.js) the same way pos.service.js's business logic
// is tested, rather than only reachable through a full HTTP request.
//
// canApproveExcess reflects whether the calling user holds purchasing:approve
// (checked by the route, passed in rather than re-checked here) — a line
// whose acceptedQty would push receivedQty past expectedQty is still
// rejected outright unless that line also sets approveExcess AND the caller
// has that permission, so a plain purchasing:receive user can never push an
// over-receive through even by guessing the flag.
async function receivePurchaseOrder({ purchaseOrderId, locationId, notes, lines, receivedById, canApproveExcess = false }) {
  const po = await prisma.purchaseOrder.findUnique({
    where: { id: purchaseOrderId },
    include: { lines: true },
  });
  if (!po) throw new NotFoundError("Purchase order not found");
  if (!["SENT_TO_VENDOR", "PARTIALLY_RECEIVED"].includes(po.status)) {
    throw new ConflictError(`Cannot receive against a PO in status ${po.status}`);
  }

  // Explicit timeout: this transaction does several sequential round-trips
  // per receipt line (PO line update, stock balance upsert+update, stock
  // movement, variant cost update, price history) against a remote Postgres
  // instance — Prisma's 5s interactive-transaction default was observed to
  // be too tight for a multi-line receipt under real network latency,
  // aborting mid-transaction with "Transaction not found" once the clock ran
  // out. 30s comfortably covers a large receipt; maxWait only affects how
  // long a caller queues for a free connection, not the transaction itself.
  return prisma.$transaction(
    async (tx) => {
      const createdReceipt = await tx.goodsReceipt.create({
        data: {
          purchaseOrderId: po.id,
          locationId,
          receivedById,
          notes,
          lines: {
            create: lines.map((l) => ({
              poLineId: l.poLineId,
              acceptedQty: l.acceptedQty,
              damagedQty: l.damagedQty ?? 0,
              differenceNotes: l.differenceNotes,
              receivedSkuOverride: l.receivedSkuOverride || null,
              photoUrls: l.photoUrls ?? [],
            })),
          },
        },
        include: { lines: true },
      });

      const excessApprovedLines = [];
      for (const receiptLine of lines) {
        const poLine = po.lines.find((l) => l.id === receiptLine.poLineId);
        if (!poLine) continue;

        const newReceivedQty = poLine.receivedQty + receiptLine.acceptedQty;
        if (newReceivedQty > poLine.expectedQty) {
          if (!receiptLine.approveExcess || !canApproveExcess) {
            throw new ConflictError(
              `Receiving ${receiptLine.acceptedQty} units for Product ID ${poLine.skuSnapshot} would exceed the expected quantity`,
              { expectedQty: poLine.expectedQty, alreadyReceived: poLine.receivedQty }
            );
          }
          // Approved overage: the line's expectedQty is raised to match what
          // was actually accepted, rather than leaving receivedQty > expectedQty
          // (which would make every other "outstanding"/"fully received"
          // computation in this codebase — e.g. PO status below, the admin
          // receive form's remaining-qty math — read as a negative or
          // nonsensical remainder).
          excessApprovedLines.push({ poLineId: poLine.id, previousExpectedQty: poLine.expectedQty, newExpectedQty: newReceivedQty });
          await tx.pOLine.update({ where: { id: poLine.id }, data: { expectedQty: newReceivedQty } });
          poLine.expectedQty = newReceivedQty;
        }

        // A line left short (receivedQty < expectedQty) keeps whatever
        // balance note this receipt provided, or its prior note if this
        // round didn't supply one. A line that just became fully received
        // has no outstanding balance left to annotate, so the note clears.
        const stillShort = newReceivedQty < poLine.expectedQty;
        await tx.pOLine.update({
          where: { id: poLine.id },
          data: {
            receivedQty: newReceivedQty,
            pendingNote: stillShort ? (receiptLine.pendingNote ?? poLine.pendingNote) : null,
          },
        });

        if (receiptLine.acceptedQty > 0) {
          const balance = await tx.stockBalance.upsert({
            where: { variantId_locationId: { variantId: poLine.variantId, locationId } },
            update: {},
            create: { variantId: poLine.variantId, locationId },
          });
          await tx.stockBalance.update({
            where: { id: balance.id },
            data: { onHand: { increment: receiptLine.acceptedQty } },
          });
          await tx.stockMovement.create({
            data: {
              variantId: poLine.variantId,
              locationId,
              type: "RECEIPT",
              quantity: receiptLine.acceptedQty,
              referenceType: "GoodsReceipt",
              referenceId: createdReceipt.id,
              performedById: receivedById,
            },
          });

          // Newly-received stock fills any WAITING BackorderAllocation rows
          // for this (variant, location) first — oldest customer order
          // waiting longest gets it before any leftover becomes general
          // sellable stock. Runs inside this same transaction so a partial
          // receipt and the backorder fill it unlocks commit or roll back
          // together; allocateWaitingBackorders itself decrements onHand
          // again for whatever it consumes, so only the remainder (if any)
          // stays as real available-to-sell onHand.
          await inventoryService.allocateWaitingBackorders(tx, {
            variantId: poLine.variantId,
            locationId,
            availableQty: receiptLine.acceptedQty,
            performedById: receivedById,
          });

          // Variant.costCents ("last known supplier cost") reflects what we
          // actually paid on the most recent real receipt, not the ordered
          // PO price, which can be renegotiated/corrected before the goods
          // arrive — this receive step is the only moment a cost becomes
          // true/confirmed rather than merely expected. PriceHistory records
          // both sides of the margin at that moment (current sale price +
          // the new cost) so later reporting can reconstruct what the margin
          // was on any given date, not just today's snapshot.
          const updatedVariant = await tx.variant.update({
            where: { id: poLine.variantId },
            data: { costCents: poLine.unitCostCents },
          });
          await tx.priceHistory.create({
            data: {
              variantId: poLine.variantId,
              priceCents: updatedVariant.priceCents,
              costCents: poLine.unitCostCents,
              changedBy: receivedById,
            },
          });
        }

        if (receiptLine.damagedQty > 0) {
          const balance = await tx.stockBalance.upsert({
            where: { variantId_locationId: { variantId: poLine.variantId, locationId } },
            update: {},
            create: { variantId: poLine.variantId, locationId },
          });
          await tx.stockBalance.update({
            where: { id: balance.id },
            data: { quarantined: { increment: receiptLine.damagedQty } },
          });
        }
      }

      const refreshedLines = await tx.pOLine.findMany({ where: { purchaseOrderId: po.id } });
      const fullyReceived = refreshedLines.every((l) => l.receivedQty >= l.expectedQty);
      const anyReceived = refreshedLines.some((l) => l.receivedQty > 0);

      await tx.purchaseOrder.update({
        where: { id: po.id },
        data: { status: fullyReceived ? "RECEIVED" : anyReceived ? "PARTIALLY_RECEIVED" : po.status },
      });

      await tx.auditLog.create({
        data: {
          userId: receivedById,
          action: "inventory.receive",
          entityType: "GoodsReceipt",
          entityId: createdReceipt.id,
          metadata: {
            purchaseOrderId: po.id,
            locationId,
            lines: lines.map((l) => ({
              poLineId: l.poLineId,
              acceptedQty: l.acceptedQty,
              damagedQty: l.damagedQty ?? 0,
              receivedSkuOverride: l.receivedSkuOverride || undefined,
            })),
            excessApprovedLines: excessApprovedLines.length ? excessApprovedLines : undefined,
          },
        },
      });

      return createdReceipt;
    },
    { timeout: 30000, maxWait: 10000 }
  );
}

module.exports = { receivePurchaseOrder };
