const { prisma } = require("@big-eds/database");
const { ConflictError, NotFoundError } = require("../lib/errors");
const inventoryService = require("./inventory.service");

// Resolves a return line still sitting in quarantine (condition DAMAGED/
// QUARANTINED/REQUIRES_INSPECTION, disposition PENDING) into one of four
// real outcomes — none of which happen automatically. A SELLABLE return
// never reaches here: it's stamped RESTOCKED immediately at return time
// (see posReturns.service.js's createReturn), the one disposition that
// needs no manager decision.
//
// - RETURN_TO_VENDOR / WRITE_OFF: the quantity permanently leaves
//   quarantined (vendor took it back, or it's a scrapped loss) — it can
//   never become sellable again from this path.
// - REPAIR: stays in quarantined (still not sellable) — just records that a
//   decision was made and why, so "awaiting repair" is now a distinct,
//   queryable state instead of being indistinguishable from "nobody's
//   looked at this yet."
// - APPROVED_CLEARANCE_SALE: the only disposition that makes the unit
//   sellable again — moves the quantity from quarantined to onHand, at a
//   manager-entered markdown price. Reuses the same Variant.priceCents/
//   compareAtCents + PriceHistory mechanism the storefront's Sale/Original
//   price UI and purchasing.service.js's receive-cost-sync already use,
//   rather than inventing a separate price surface. This marks down the
//   VARIANT (the whole SKU), not just this one physical unit — acceptable
//   for floor-model/one-off clearance items where the remaining SKU should
//   be marked down together, not a separate per-unit price tier.
async function resolveDisposition({
  returnLineId,
  disposition,
  dispositionNotes,
  clearancePriceCents,
  decidedById,
}) {
  return prisma.$transaction(async (tx) => {
    const line = await tx.returnLine.findUnique({ where: { id: returnLineId }, include: { variant: true } });
    if (!line) throw new NotFoundError("Return line not found");
    if (line.disposition !== "PENDING") {
      throw new ConflictError("This return line has already been resolved", { disposition: line.disposition });
    }
    if (!line.locationId) {
      throw new ConflictError("This return line has no stock location on record and can't be resolved automatically");
    }
    if (disposition === "APPROVED_CLEARANCE_SALE" && !(clearancePriceCents > 0)) {
      throw new ConflictError("A clearance price is required to approve a clearance sale");
    }

    const updateData = {
      disposition,
      dispositionNotes,
      dispositionById: decidedById,
      dispositionAt: new Date(),
      clearancePriceCents: disposition === "APPROVED_CLEARANCE_SALE" ? clearancePriceCents : null,
    };

    if (disposition === "RETURN_TO_VENDOR" || disposition === "WRITE_OFF") {
      // getOrCreateBalance takes a row-level SELECT ... FOR UPDATE lock
      // before this transaction mutates quarantined — same protection every
      // other stock-mutating path in inventory.service.js uses.
      const balance = await inventoryService.getOrCreateBalance(tx, line.variantId, line.locationId);
      if (balance.quarantined < line.quantity) {
        throw new ConflictError("Quarantined quantity is less than this return line's quantity", {
          quarantined: balance.quarantined,
          requested: line.quantity,
        });
      }
      await tx.stockBalance.update({
        where: { id: balance.id },
        data: { quarantined: { decrement: line.quantity } },
      });
      await tx.stockMovement.create({
        data: {
          variantId: line.variantId,
          locationId: line.locationId,
          type: disposition,
          quantity: line.quantity,
          reasonCode: `return_disposition:${disposition.toLowerCase()}`,
          referenceType: "ReturnLine",
          referenceId: line.id,
          performedById: decidedById,
        },
      });
    } else if (disposition === "APPROVED_CLEARANCE_SALE") {
      const balance = await inventoryService.getOrCreateBalance(tx, line.variantId, line.locationId);
      if (balance.quarantined < line.quantity) {
        throw new ConflictError("Quarantined quantity is less than this return line's quantity", {
          quarantined: balance.quarantined,
          requested: line.quantity,
        });
      }
      await tx.stockBalance.update({
        where: { id: balance.id },
        data: {
          quarantined: { decrement: line.quantity },
          onHand: { increment: line.quantity },
        },
      });
      await tx.stockMovement.create({
        data: {
          variantId: line.variantId,
          locationId: line.locationId,
          type: "CLEARANCE_RELEASE",
          quantity: line.quantity,
          reasonCode: "return_disposition:approved_clearance_sale",
          referenceType: "ReturnLine",
          referenceId: line.id,
          performedById: decidedById,
        },
      });

      await tx.variant.update({
        where: { id: line.variantId },
        data: {
          priceCents: clearancePriceCents,
          compareAtCents: line.variant.compareAtCents ?? line.variant.priceCents,
        },
      });
      await tx.priceHistory.create({
        data: {
          variantId: line.variantId,
          priceCents: clearancePriceCents,
          costCents: line.variant.costCents,
          changedBy: decidedById,
        },
      });
    }
    // REPAIR: no stock movement — the quantity stays in quarantined exactly
    // as it was; only the disposition/notes/decidedBy fields below change.

    const updated = await tx.returnLine.update({ where: { id: line.id }, data: updateData });

    await tx.auditLog.create({
      data: {
        userId: decidedById,
        action: "return.disposition.resolve",
        entityType: "ReturnLine",
        entityId: line.id,
        metadata: { disposition, clearancePriceCents: clearancePriceCents ?? undefined },
      },
    });

    return updated;
  });
}

module.exports = { resolveDisposition };
