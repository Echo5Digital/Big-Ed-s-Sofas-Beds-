const express = require("express");
const { prisma, Prisma } = require("@big-eds/database");
const {
  stockAdjustSchema,
  stockTransferSchema,
  floorHoldSchema,
  countCreateSchema,
  countSubmitSchema,
  countApproveSchema,
  returnDispositionResolveSchema,
} = require("@big-eds/validation");
const { LOW_STOCK_THRESHOLD } = require("@big-eds/config");
const { asyncHandler } = require("../middleware/asyncHandler");
const { validateBody } = require("../middleware/validate");
const { requireAuth, requirePermission } = require("../middleware/auth");
const { NotFoundError, ConflictError } = require("../lib/errors");
const inventoryService = require("../services/inventory.service");
const countsService = require("../services/counts.service");
const returnDispositionService = require("../services/returnDisposition.service");
const { escapeLikeWildcards } = require("../lib/searchText");

const router = express.Router();

router.use(requireAuth);

router.get(
  "/locations",
  requirePermission("inventory:read"),
  asyncHandler(async (req, res) => {
    const locations = await prisma.location.findMany({ orderBy: { name: "asc" } });
    res.json({ locations });
  })
);

router.get(
  "/balances",
  requirePermission("inventory:read"),
  asyncHandler(async (req, res) => {
    const { locationId, lowStockOnly, supplierId, q } = req.query;

    await inventoryService.expireStaleReservations();

    // lowStockOnly used to be filtered in JS after fetching every (variant,
    // location) row in the store — availableToSell is a computed expression
    // (onHand - reserved - quarantined), not a stored column, so Prisma's
    // query builder can't filter on it directly. At catalog scale that meant
    // transferring the *entire* StockBalance table (joined to variant/
    // product/supplier/location) over the network just to keep the handful
    // of low-stock rows, every time this view loaded with the low-stock
    // toggle on — the same class of problem dashboard.routes.js's own
    // low-stock tile already solved with a raw SQL comparison. This does the
    // same GREATEST(onHand - reserved - quarantined, 0) <= threshold
    // comparison in SQL, combined with the existing locationId/supplierId/q
    // filters, via Prisma.sql/Prisma.join so every value is still a bound
    // parameter — never raw string concatenation.
    const conditions = [];
    if (locationId) conditions.push(Prisma.sql`sb."locationId" = ${String(locationId)}`);
    if (supplierId) conditions.push(Prisma.sql`p."supplierId" = ${String(supplierId)}`);
    if (q) {
      const likeQuery = `%${escapeLikeWildcards(String(q))}%`;
      conditions.push(Prisma.sql`(v.sku ILIKE ${likeQuery} ESCAPE '\\' OR p.name ILIKE ${likeQuery} ESCAPE '\\')`);
    }
    if (lowStockOnly === "true") {
      conditions.push(
        Prisma.sql`GREATEST(sb."onHand" - sb.reserved - sb.quarantined - sb."floorHold", 0) <= ${LOW_STOCK_THRESHOLD}`
      );
    }
    const whereClause = conditions.length > 0 ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}` : Prisma.empty;

    // Sorted by product/SKU/location, not by recency: sorting by updatedAt
    // made every row jump to the top of the table the moment it was adjusted
    // or transferred, so saving a change made the row you were just looking
    // at disappear from view and reappear elsewhere — confusing during the
    // normal adjust-and-verify flow. A stable sort keeps a row in the same
    // place before and after editing it.
    const rows = await prisma.$queryRaw`
      SELECT
        sb.id AS id,
        sb."variantId" AS "variantId",
        v.sku AS sku,
        p.name AS "productName",
        v.name AS "variantName",
        v."costCents" AS "costCents",
        p."supplierId" AS "supplierId",
        s.name AS "supplierName",
        sb."locationId" AS "locationId",
        l.name AS "locationName",
        sb."onHand" AS "onHand",
        sb.reserved AS reserved,
        sb.quarantined AS quarantined,
        sb."floorHold" AS "floorHold",
        GREATEST(sb."onHand" - sb.reserved - sb.quarantined - sb."floorHold", 0) AS "availableToSell",
        sb."updatedAt" AS "updatedAt"
      FROM "StockBalance" sb
      JOIN "Variant" v ON v.id = sb."variantId"
      JOIN "Product" p ON p.id = v."productId"
      JOIN "Location" l ON l.id = sb."locationId"
      LEFT JOIN "Supplier" s ON s.id = p."supplierId"
      ${whereClause}
      ORDER BY p.name ASC, v.sku ASC, l.name ASC
    `;

    const balances = rows.map((b) => ({
      id: b.id,
      variantId: b.variantId,
      sku: b.sku,
      productName: b.productName,
      variantName: b.variantName,
      costCents: b.costCents,
      supplierId: b.supplierId,
      supplierName: b.supplierName,
      locationId: b.locationId,
      locationName: b.locationName,
      onHand: b.onHand,
      reserved: b.reserved,
      quarantined: b.quarantined,
      floorHold: b.floorHold,
      availableToSell: b.availableToSell,
      // Suggestion only — tops back up to 2x the low-stock threshold. A
      // manager must still review and approve any PO created from this
      // (see purchase-orders/:id/approve); nothing here orders automatically.
      suggestedReorderQty:
        b.availableToSell <= LOW_STOCK_THRESHOLD ? Math.max(0, LOW_STOCK_THRESHOLD * 2 - b.availableToSell) : 0,
      updatedAt: b.updatedAt,
    }));

    res.json({ balances });
  })
);

router.get(
  "/movements",
  requirePermission("inventory:read"),
  asyncHandler(async (req, res) => {
    const { variantId, locationId, take = "50" } = req.query;

    const movements = await prisma.stockMovement.findMany({
      where: {
        ...(variantId ? { variantId: String(variantId) } : {}),
        ...(locationId ? { locationId: String(locationId) } : {}),
      },
      include: {
        variant: { select: { sku: true, name: true } },
        location: { select: { name: true } },
        performedBy: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: Math.min(200, Number(take) || 50),
    });

    res.json({ movements });
  })
);

router.post(
  "/adjust",
  requirePermission("inventory:adjust"),
  validateBody(stockAdjustSchema),
  asyncHandler(async (req, res) => {
    const movement = await inventoryService.adjustStock({
      ...req.body,
      performedById: req.user.id,
    });
    res.status(201).json({ movement });
  })
);

router.post(
  "/transfer",
  requirePermission("inventory:adjust"),
  validateBody(stockTransferSchema),
  asyncHandler(async (req, res) => {
    const transfer = await inventoryService.initiateTransfer({
      ...req.body,
      performedById: req.user.id,
    });
    res.status(201).json({ transfer });
  })
);

router.get(
  "/transfers",
  requirePermission("inventory:read"),
  asyncHandler(async (req, res) => {
    const { status } = req.query;
    const transfers = await prisma.transfer.findMany({
      where: status ? { status: String(status) } : undefined,
      include: {
        variant: { select: { sku: true, name: true, product: { select: { name: true } } } },
        fromLocation: { select: { name: true } },
        toLocation: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    res.json({ transfers });
  })
);

router.post(
  "/transfers/:id/complete",
  requirePermission("inventory:adjust"),
  asyncHandler(async (req, res) => {
    const transfer = await inventoryService.completeTransfer({
      transferId: req.params.id,
      performedById: req.user.id,
    });
    res.json({ transfer });
  })
);

router.post(
  "/transfers/:id/cancel",
  requirePermission("inventory:adjust"),
  asyncHandler(async (req, res) => {
    const transfer = await inventoryService.cancelTransfer({
      transferId: req.params.id,
      performedById: req.user.id,
    });
    res.json({ transfer });
  })
);

router.post(
  "/floor-hold",
  requirePermission("inventory:adjust"),
  validateBody(floorHoldSchema),
  asyncHandler(async (req, res) => {
    const { action, ...rest } = req.body;
    const movement =
      action === "HOLD"
        ? await inventoryService.holdForFloorDisplay({ ...rest, performedById: req.user.id })
        : await inventoryService.releaseFloorHold({ ...rest, performedById: req.user.id });
    res.status(201).json({ movement });
  })
);

router.get(
  "/counts",
  requirePermission("inventory:read"),
  asyncHandler(async (req, res) => {
    // Hard-capped (same convention as orders.routes.js/reports.routes.js) —
    // previously had no take at all, so every cycle count ever submitted,
    // with all of its lines, was fetched on every call. Backs the admin
    // Inventory Counts list, so a cap rather than true pagination for now.
    const counts = await prisma.count.findMany({
      include: countsService.COUNT_DETAIL_INCLUDE,
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    res.json({ counts });
  })
);

router.get(
  "/counts/:id",
  requirePermission("inventory:read"),
  asyncHandler(async (req, res) => {
    const count = await prisma.count.findUnique({
      where: { id: req.params.id },
      include: countsService.COUNT_DETAIL_INCLUDE,
    });
    if (!count) throw new NotFoundError("Count not found");
    res.json({ count });
  })
);

router.post(
  "/counts",
  requirePermission("inventory:adjust"),
  validateBody(countCreateSchema),
  asyncHandler(async (req, res) => {
    const { locationId, notes, lines } = req.body;
    const count = await prisma.count.create({
      data: {
        locationId,
        notes,
        lines: { create: lines.map((l) => ({ variantId: l.variantId, expectedQty: l.expectedQty })) },
      },
      include: { lines: true },
    });
    res.status(201).json({ count });
  })
);

// Computes/stores counted quantities and discrepancies and moves the count
// to PENDING_APPROVAL — deliberately does NOT touch StockBalance. Applying
// the discrepancy adjustments now requires a separate manager approval (see
// POST /counts/:id/approve below); this split is what makes the five
// mandatory inventory controls' "require manager approval for adjustments"
// rule real instead of a submit-and-it's-already-live operation.
router.post(
  "/counts/:id/submit",
  requirePermission("inventory:adjust"),
  validateBody(countSubmitSchema),
  asyncHandler(async (req, res) => {
    const count = await countsService.submitCount({
      countId: req.params.id,
      lines: req.body.lines,
      submittedById: req.user.id,
    });
    res.json({ count });
  })
);

// Manager-gated (reuses purchasing:approve — the same "manager approval
// gate" permission already used for PO approval, rather than a new
// permission key) decision on a PENDING_APPROVAL count. Approving applies
// every non-zero discrepancy to StockBalance atomically; rejecting leaves
// stock untouched and sends the count back to OPEN so counted quantities
// can be re-entered (e.g. after a recount), recording why.
router.post(
  "/counts/:id/approve",
  requirePermission("purchasing:approve"),
  validateBody(countApproveSchema),
  asyncHandler(async (req, res) => {
    const count = await countsService.approveCount({
      countId: req.params.id,
      approve: req.body.approve,
      rejectionReason: req.body.rejectionReason,
      decidedById: req.user.id,
    });
    res.json({ count });
  })
);

// --- Return disposition ---------------------------------------------------
// Return lines still sitting in quarantine with no decision made — a
// DAMAGED/QUARANTINED/REQUIRES_INSPECTION return never automatically
// becomes sellable (see posReturns.service.js), so this is the queue a
// manager works from to resolve each one. SELLABLE returns never appear
// here — they're stamped RESTOCKED immediately at return time.
router.get(
  "/returns/pending-disposition",
  requirePermission("inventory:read"),
  asyncHandler(async (req, res) => {
    const lines = await prisma.returnLine.findMany({
      where: { disposition: "PENDING" },
      include: {
        variant: { select: { sku: true, name: true, product: { select: { name: true } } } },
        location: { select: { name: true } },
        returnTransaction: { select: { receiptNumber: true, createdAt: true, orderId: true } },
      },
      orderBy: { createdAt: "asc" },
      take: 200,
    });
    res.json({ lines });
  })
);

router.post(
  "/returns/disposition/:lineId/resolve",
  requirePermission("purchasing:approve"),
  validateBody(returnDispositionResolveSchema),
  asyncHandler(async (req, res) => {
    const line = await returnDispositionService.resolveDisposition({
      returnLineId: req.params.lineId,
      disposition: req.body.disposition,
      dispositionNotes: req.body.dispositionNotes,
      clearancePriceCents: req.body.clearancePriceCents,
      decidedById: req.user.id,
    });
    res.json({ line });
  })
);

// --- Backorders ------------------------------------------------------------
// Internal-only staff queue (see reserveStock's allowBackorder path in
// inventory.service.js and orders.routes.js's checkout) — customers see no
// difference between a fully-reserved order and one with a gap recorded
// here; this is purely so staff know a line is still waiting on a PO
// before treating the order as truly ready to pick/deliver. Rows close
// automatically (status -> ALLOCATED) once receivePurchaseOrder's
// allocateWaitingBackorders fills them — there is no manual "resolve"
// action the way Counts/Quarantine have, only cancel for a genuinely dead
// order (e.g. the customer's order itself got canceled).
router.get(
  "/backorders",
  requirePermission("inventory:read"),
  asyncHandler(async (req, res) => {
    const backorders = await prisma.backorderAllocation.findMany({
      where: { status: "WAITING" },
      include: {
        variant: { select: { sku: true, name: true, product: { select: { name: true } } } },
        location: { select: { name: true } },
        order: { select: { orderNumber: true, createdAt: true } },
      },
      orderBy: { createdAt: "asc" },
      take: 200,
    });
    res.json({ backorders });
  })
);

router.post(
  "/backorders/:id/cancel",
  requirePermission("inventory:adjust"),
  asyncHandler(async (req, res) => {
    const backorder = await prisma.backorderAllocation.findUnique({ where: { id: req.params.id } });
    if (!backorder) throw new NotFoundError("Backorder allocation not found");
    if (backorder.status !== "WAITING") {
      throw new ConflictError(`Cannot cancel a backorder allocation in status ${backorder.status}`);
    }

    const updated = await prisma.backorderAllocation.update({
      where: { id: backorder.id },
      data: { status: "CANCELED" },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "inventory.backorder.cancel",
        entityType: "BackorderAllocation",
        entityId: backorder.id,
        metadata: { variantId: backorder.variantId, locationId: backorder.locationId, orderId: backorder.orderId, quantity: backorder.quantity },
      },
    });

    res.json({ backorder: updated });
  })
);

module.exports = router;
