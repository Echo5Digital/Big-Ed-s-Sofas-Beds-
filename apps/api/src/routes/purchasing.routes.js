const express = require("express");
const multer = require("multer");
const PDFDocument = require("pdfkit");
const { prisma } = require("@big-eds/database");
const {
  supplierCreateSchema,
  supplierUpdateSchema,
  purchaseOrderCreateSchema,
  purchaseOrderUpdateSchema,
  purchaseOrderApproveSchema,
  goodsReceiptCreateSchema,
} = require("@big-eds/validation");
const { asyncHandler } = require("../middleware/asyncHandler");
const { validateBody } = require("../middleware/validate");
const { requireAuth, requirePermission } = require("../middleware/auth");
const { NotFoundError, ConflictError, ValidationError } = require("../lib/errors");
const { nextSequenceValue } = require("../lib/sequentialNumber");
const cloudinary = require("../lib/cloudinary");
const purchasingService = require("../services/purchasing.service");

const router = express.Router();

router.use(requireAuth);

// --- Suppliers ---------------------------------------------------------

router.get(
  "/suppliers",
  requirePermission("purchasing:read"),
  asyncHandler(async (req, res) => {
    // No search/pagination UI exists for this list yet (small today), but a
    // hard cap here matches the convention used elsewhere in this file/app
    // (purchase-orders below, orders.routes.js, reports.routes.js) so this
    // endpoint can never return a truly unbounded result set as the
    // supplier list grows.
    const suppliers = await prisma.supplier.findMany({ orderBy: { name: "asc" }, take: 500 });
    res.json({ suppliers });
  })
);

router.post(
  "/suppliers",
  requirePermission("purchasing:write"),
  validateBody(supplierCreateSchema),
  asyncHandler(async (req, res) => {
    const supplier = await prisma.supplier.create({ data: req.body });
    res.status(201).json({ supplier });
  })
);

router.patch(
  "/suppliers/:id",
  requirePermission("purchasing:write"),
  validateBody(supplierUpdateSchema),
  asyncHandler(async (req, res) => {
    const supplier = await prisma.supplier.update({ where: { id: req.params.id }, data: req.body });
    res.json({ supplier });
  })
);

// --- Purchase Orders -----------------------------------------------------

async function nextPoNumber(db) {
  const count = await nextSequenceValue("purchaseOrder", db);
  return `PO-${1000 + count}`;
}

function serializePO(po) {
  return {
    id: po.id,
    poNumber: po.poNumber,
    status: po.status,
    supplier: po.supplier ? { id: po.supplier.id, name: po.supplier.name } : undefined,
    locationId: po.locationId,
    notes: po.notes,
    approvedAt: po.approvedAt,
    lines: po.lines?.map((l) => ({
      id: l.id,
      variantId: l.variantId,
      skuSnapshot: l.skuSnapshot,
      expectedQty: l.expectedQty,
      receivedQty: l.receivedQty,
      unitCostCents: l.unitCostCents,
      taxCents: l.taxCents,
      freightCents: l.freightCents,
      expectedDate: l.expectedDate,
      pendingNote: l.pendingNote,
    })),
    // Only populated when the caller's query included goodsReceipts (the
    // single-PO GET below) — the list endpoint doesn't fetch this relation,
    // so it stays undefined there rather than silently omitting real data.
    goodsReceipts: po.goodsReceipts?.map((r) => ({
      id: r.id,
      notes: r.notes,
      createdAt: r.createdAt,
      lines: r.lines.map((l) => ({
        id: l.id,
        poLineId: l.poLineId,
        acceptedQty: l.acceptedQty,
        damagedQty: l.damagedQty,
        differenceNotes: l.differenceNotes,
        receivedSkuOverride: l.receivedSkuOverride,
        photoUrls: l.photoUrls,
      })),
    })),
    createdAt: po.createdAt,
    updatedAt: po.updatedAt,
  };
}

// `status=ACTIVE`/`status=COMPLETED` are admin-UI convenience filters (the
// Purchasing list's two tabs) layered on top of the real PurchaseOrderStatus
// enum — "Completed" means fully RECEIVED, everything else (including
// CANCELED) is still "Active" so it doesn't silently disappear from view.
// A caller can still pass an exact status (e.g. ?status=DRAFT) as before.
function statusFilterFromQuery(status) {
  if (!status) return undefined;
  if (status === "ACTIVE") return { not: "RECEIVED" };
  if (status === "COMPLETED") return "RECEIVED";
  return String(status);
}

router.get(
  "/purchase-orders",
  requirePermission("purchasing:read"),
  asyncHandler(async (req, res) => {
    const { status } = req.query;
    // Hard-capped (same convention as orders.routes.js/reports.routes.js) —
    // previously had no take/skip at all, so every PO ever created, with all
    // of its lines, was fetched on every list-page load/tab switch, growing
    // linearly with PO history forever. No search/pagination UI exists for
    // this list yet, so a cap rather than true pagination for now.
    const purchaseOrders = await prisma.purchaseOrder.findMany({
      where: status ? { status: statusFilterFromQuery(status) } : undefined,
      include: { supplier: true, lines: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    res.json({ purchaseOrders: purchaseOrders.map(serializePO) });
  })
);

router.get(
  "/purchase-orders/:id",
  requirePermission("purchasing:read"),
  asyncHandler(async (req, res) => {
    const po = await prisma.purchaseOrder.findUnique({
      where: { id: req.params.id },
      include: { supplier: true, lines: { include: { variant: true } }, goodsReceipts: { include: { lines: true } } },
    });
    if (!po) throw new NotFoundError("Purchase order not found");
    res.json({ purchaseOrder: serializePO(po) });
  })
);

router.post(
  "/purchase-orders",
  requirePermission("purchasing:write"),
  validateBody(purchaseOrderCreateSchema),
  asyncHandler(async (req, res) => {
    const { lines, ...poData } = req.body;

    const variants = await prisma.variant.findMany({
      where: { id: { in: lines.map((l) => l.variantId) } },
    });
    const variantById = new Map(variants.map((v) => [v.id, v]));

    const po = await prisma.$transaction(async (tx) => {
      const poNumber = await nextPoNumber(tx);
      return tx.purchaseOrder.create({
        data: {
          poNumber,
          status: "DRAFT",
          supplierId: poData.supplierId,
          locationId: poData.locationId,
          notes: poData.notes,
          createdById: req.user.id,
          lines: {
            create: lines.map((l) => ({
              variantId: l.variantId,
              skuSnapshot: variantById.get(l.variantId)?.sku ?? "UNKNOWN",
              expectedQty: l.expectedQty,
              unitCostCents: l.unitCostCents,
              taxCents: l.taxCents ?? 0,
              freightCents: l.freightCents ?? 0,
              expectedDate: l.expectedDate ? new Date(l.expectedDate) : undefined,
            })),
          },
        },
        include: { supplier: true, lines: true },
      });
    });

    res.status(201).json({ purchaseOrder: serializePO(po) });
  })
);

// DRAFT-only edit: location, notes, and each existing line's qty/cost/tax/
// freight/expected date. Deliberately doesn't let a caller add/remove lines
// or repick a line's variant — this is for filling in the numbers on a PO
// that already has its SKUs set (e.g. the Inventory bulk hand-off), not a
// full re-draft. Once submitted, line amounts are what's being approved, so
// editing in place after that would bypass the approval it already has.
router.patch(
  "/purchase-orders/:id",
  requirePermission("purchasing:write"),
  validateBody(purchaseOrderUpdateSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.purchaseOrder.findUnique({
      where: { id: req.params.id },
      include: { lines: true },
    });
    if (!existing) throw new NotFoundError("Purchase order not found");
    if (existing.status !== "DRAFT") {
      throw new ConflictError(`Cannot edit a PO in status ${existing.status}`);
    }

    const { locationId, notes, lines } = req.body;

    if (lines) {
      const existingLineIds = new Set(existing.lines.map((l) => l.id));
      for (const line of lines) {
        if (!existingLineIds.has(line.id)) {
          throw new ConflictError(`Line ${line.id} does not belong to this purchase order`);
        }
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (lines) {
        for (const line of lines) {
          await tx.pOLine.update({
            where: { id: line.id },
            data: {
              expectedQty: line.expectedQty,
              unitCostCents: line.unitCostCents,
              taxCents: line.taxCents ?? 0,
              freightCents: line.freightCents ?? 0,
              expectedDate: line.expectedDate ? new Date(line.expectedDate) : null,
            },
          });
        }
      }

      return tx.purchaseOrder.update({
        where: { id: existing.id },
        data: {
          locationId: locationId ?? undefined,
          notes: notes ?? undefined,
        },
        include: { supplier: true, lines: true },
      });
    });

    res.json({ purchaseOrder: serializePO(updated) });
  })
);

router.post(
  "/purchase-orders/:id/submit",
  requirePermission("purchasing:write"),
  asyncHandler(async (req, res) => {
    const po = await prisma.purchaseOrder.findUnique({ where: { id: req.params.id } });
    if (!po) throw new NotFoundError("Purchase order not found");
    if (po.status !== "DRAFT") {
      throw new ConflictError(`Cannot submit a PO in status ${po.status}`);
    }

    const updated = await prisma.purchaseOrder.update({
      where: { id: po.id },
      data: { status: "AWAITING_APPROVAL" },
      include: { supplier: true, lines: true },
    });

    res.json({ purchaseOrder: serializePO(updated) });
  })
);

// Low-stock reorder suggestions always require this manager approval step
// before a PO can be sent to a vendor — never auto-send.
router.post(
  "/purchase-orders/:id/approve",
  requirePermission("purchasing:approve"),
  validateBody(purchaseOrderApproveSchema),
  asyncHandler(async (req, res) => {
    const po = await prisma.purchaseOrder.findUnique({ where: { id: req.params.id } });
    if (!po) throw new NotFoundError("Purchase order not found");
    if (po.status !== "AWAITING_APPROVAL") {
      throw new ConflictError(`Cannot approve a PO in status ${po.status}`);
    }

    const updated = await prisma.purchaseOrder.update({
      where: { id: po.id },
      data: req.body.approve
        ? { status: "SENT_TO_VENDOR", approvedById: req.user.id, approvedAt: new Date() }
        : { status: "DRAFT" },
      include: { supplier: true, lines: true },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: req.body.approve ? "po.approve" : "po.reject",
        entityType: "PurchaseOrder",
        entityId: po.id,
      },
    });

    res.json({ purchaseOrder: serializePO(updated) });
  })
);

router.get(
  "/purchase-orders/:id/export",
  requirePermission("purchasing:read"),
  asyncHandler(async (req, res) => {
    const po = await prisma.purchaseOrder.findUnique({
      where: { id: req.params.id },
      include: { supplier: true, lines: { include: { variant: { include: { product: true } } } } },
    });
    if (!po) throw new NotFoundError("Purchase order not found");

    // Structured JSON a PDF template (or any other export) would consume.
    // The actual PDF render lives at /export.pdf below — this endpoint stays
    // for any caller that wants the raw data rather than a file download.
    res.json({
      poNumber: po.poNumber,
      supplier: po.supplier.name,
      status: po.status,
      lines: po.lines.map((l) => ({
        sku: l.skuSnapshot,
        product: l.variant.product.name,
        variant: l.variant.name,
        expectedQty: l.expectedQty,
        unitCostCents: l.unitCostCents,
        expectedDate: l.expectedDate,
        lineTotalCents: l.expectedQty * l.unitCostCents + l.taxCents + l.freightCents,
      })),
    });
  })
);

function formatCurrencyFromCents(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

router.get(
  "/purchase-orders/:id/export.pdf",
  requirePermission("purchasing:read"),
  asyncHandler(async (req, res) => {
    const po = await prisma.purchaseOrder.findUnique({
      where: { id: req.params.id },
      include: {
        supplier: true,
        lines: { include: { variant: { include: { product: true } } } },
      },
    });
    if (!po) throw new NotFoundError("Purchase order not found");

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${po.poNumber}.pdf"`);

    const doc = new PDFDocument({ size: "LETTER", margin: 50 });
    doc.pipe(res);

    doc.fontSize(20).text("Purchase Order", { continued: true }).fontSize(20).text(`  ${po.poNumber}`);
    doc.moveDown(0.5);
    doc.fontSize(10).fillColor("#555").text(`Status: ${po.status.replaceAll("_", " ")}`);
    doc.text(`Supplier: ${po.supplier.name}`);
    doc.text("Created by: Big Ed's Sofas & Beds");
    doc.text(`Created: ${po.createdAt.toLocaleDateString()}`);
    if (po.notes) doc.text(`Notes: ${po.notes}`);
    doc.fillColor("#000");
    doc.moveDown();

    const columns = [
      { label: "Product ID", width: 100 },
      { label: "Product", width: 140 },
      { label: "Expected", width: 70 },
      { label: "Qty", width: 40 },
      { label: "Unit Cost", width: 70 },
      { label: "Line Total", width: 70 },
    ];

    function drawRow(y, cells, { bold = false } = {}) {
      let x = doc.page.margins.left;
      doc.fontSize(9).font(bold ? "Helvetica-Bold" : "Helvetica");
      columns.forEach((col, i) => {
        doc.text(String(cells[i] ?? ""), x, y, { width: col.width, ellipsis: true });
        x += col.width;
      });
    }

    let y = doc.y;
    drawRow(y, columns.map((c) => c.label), { bold: true });
    y += 16;
    doc
      .moveTo(doc.page.margins.left, y - 4)
      .lineTo(doc.page.margins.left + columns.reduce((sum, c) => sum + c.width, 0), y - 4)
      .strokeColor("#ccc")
      .stroke();

    let grandTotalCents = 0;
    for (const line of po.lines) {
      if (y > doc.page.height - doc.page.margins.bottom - 40) {
        doc.addPage();
        y = doc.page.margins.top;
      }
      const lineTotalCents = line.expectedQty * line.unitCostCents + line.taxCents + line.freightCents;
      grandTotalCents += lineTotalCents;
      drawRow(y, [
        line.skuSnapshot,
        line.variant.product.name,
        line.expectedDate ? new Date(line.expectedDate).toLocaleDateString() : "—",
        line.expectedQty,
        formatCurrencyFromCents(line.unitCostCents),
        formatCurrencyFromCents(lineTotalCents),
      ]);
      y += 18;
    }

    y += 8;
    doc
      .moveTo(doc.page.margins.left, y - 4)
      .lineTo(doc.page.margins.left + columns.reduce((sum, c) => sum + c.width, 0), y - 4)
      .strokeColor("#ccc")
      .stroke();
    doc.fontSize(10).font("Helvetica-Bold").text(`Total: ${formatCurrencyFromCents(grandTotalCents)}`, doc.page.margins.left, y, {
      width: columns.reduce((sum, c) => sum + c.width, 0),
      align: "right",
    });

    doc.end();
  })
);

// --- Receiving -----------------------------------------------------------

// Separate from POST /catalog/admin/images (gated on catalog:write, which a
// SALESMAN doing receiving doesn't hold): discrepancy photos are uploaded by
// whoever can receive stock, not whoever can edit the live catalog. Same
// memory-buffer-then-stream-to-Cloudinary approach as that endpoint, under
// its own "receiving" folder.
const ALLOWED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

const uploadReceivingPhoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_PHOTO_TYPES.has(file.mimetype)) {
      return cb(new ValidationError({ file: "Only JPEG, PNG, WebP, or GIF images are allowed" }));
    }
    cb(null, true);
  },
});

function uploadReceivingPhotoToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "receiving", resource_type: "image" },
      (err, result) => (err ? reject(err) : resolve(result))
    );
    stream.end(buffer);
  });
}

router.post(
  "/receiving-photos",
  requirePermission("purchasing:receive"),
  uploadReceivingPhoto.array("photos", 10),
  asyncHandler(async (req, res) => {
    const files = req.files || [];
    if (files.length === 0) {
      throw new ValidationError({ photos: "At least one photo file is required" });
    }
    const uploaded = await Promise.all(files.map((file) => uploadReceivingPhotoToCloudinary(file.buffer)));
    res.status(201).json({ urls: uploaded.map((result) => result.secure_url) });
  })
);

router.post(
  "/purchase-orders/:id/receive",
  requirePermission("purchasing:receive"),
  validateBody(goodsReceiptCreateSchema),
  asyncHandler(async (req, res) => {
    const receipt = await purchasingService.receivePurchaseOrder({
      purchaseOrderId: req.params.id,
      locationId: req.body.locationId,
      notes: req.body.notes,
      lines: req.body.lines,
      receivedById: req.user.id,
      canApproveExcess: req.user.permissions.has("purchasing:approve"),
    });

    res.status(201).json({ goodsReceipt: receipt });
  })
);

module.exports = router;
