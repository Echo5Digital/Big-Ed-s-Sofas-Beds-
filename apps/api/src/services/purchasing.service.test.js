const { prisma } = require("@big-eds/database");
const purchasingService = require("./purchasing.service");
const inventoryService = require("./inventory.service");

// Runs against the real dev database (same convention as pos.service.test.js
// and catalog.routes.test.js — no Prisma mock layer). Covers the
// receivePurchaseOrder transaction, with particular focus on the
// Variant.costCents ("last known supplier cost") + PriceHistory sync added
// alongside the Purchase Price feature: receiving real stock against a PO
// line must update the variant's cost to that line's unitCostCents and leave
// an auditable PriceHistory row, while an all-damaged or zero-quantity
// receipt line (no real stock actually accepted) must NOT touch cost at all.
describe("purchasing.service — receivePurchaseOrder cost sync", () => {
  let supplier;
  let location;
  let product;
  let variant;

  beforeAll(async () => {
    supplier = await prisma.supplier.create({
      data: { name: `Cost Sync Test Supplier ${Date.now()}` },
    });
    location = await prisma.location.create({
      data: { name: "Cost Sync Test Warehouse", type: "WAREHOUSE", isActive: true },
    });
    product = await prisma.product.create({
      data: {
        name: `Cost Sync Test Product ${Date.now()}`,
        slug: `cost-sync-test-${Date.now()}`,
        status: "ACTIVE",
      },
    });
    variant = await prisma.variant.create({
      data: {
        productId: product.id,
        sku: `COST-SYNC-TEST-${Date.now()}`,
        name: "Default",
        priceCents: 100000,
        costCents: null,
      },
    });
  });

  afterAll(async () => {
    await prisma.priceHistory.deleteMany({ where: { variantId: variant.id } });
    await prisma.receiptLine.deleteMany({ where: { poLine: { variantId: variant.id } } });
    await prisma.goodsReceipt.deleteMany({ where: { purchaseOrder: { lines: { some: { variantId: variant.id } } } } });
    await prisma.pOLine.deleteMany({ where: { variantId: variant.id } });
    await prisma.purchaseOrder.deleteMany({ where: { supplierId: supplier.id } });
    await prisma.stockMovement.deleteMany({ where: { variantId: variant.id } });
    await prisma.stockBalance.deleteMany({ where: { variantId: variant.id } });
    await prisma.variant.delete({ where: { id: variant.id } });
    await prisma.product.delete({ where: { id: product.id } });
    await prisma.location.delete({ where: { id: location.id } });
    await prisma.supplier.delete({ where: { id: supplier.id } });
  });

  async function createSentPO(unitCostCents, expectedQty = 10) {
    const count = await prisma.purchaseOrder.count();
    return prisma.purchaseOrder.create({
      data: {
        poNumber: `PO-COST-SYNC-${count + 1}-${Date.now()}`,
        status: "SENT_TO_VENDOR",
        supplierId: supplier.id,
        locationId: location.id,
        lines: {
          create: [{ variantId: variant.id, skuSnapshot: variant.sku, expectedQty, unitCostCents }],
        },
      },
      include: { lines: true },
    });
  }

  it("sets Variant.costCents to the received line's unitCostCents and writes a PriceHistory row", async () => {
    const po = await createSentPO(42000);
    const poLine = po.lines[0];

    await purchasingService.receivePurchaseOrder({
      purchaseOrderId: po.id,
      locationId: location.id,
      lines: [{ poLineId: poLine.id, acceptedQty: 10 }],
      receivedById: null,
    });

    const updated = await prisma.variant.findUnique({ where: { id: variant.id } });
    expect(updated.costCents).toBe(42000);

    const history = await prisma.priceHistory.findFirst({
      where: { variantId: variant.id, costCents: 42000 },
      orderBy: { effectiveAt: "desc" },
    });
    expect(history).not.toBeNull();
    expect(history.priceCents).toBe(100000);
  });

  it("updates costCents again on a later receipt at a different price (most-recent-wins)", async () => {
    const po = await createSentPO(55000);
    const poLine = po.lines[0];

    await purchasingService.receivePurchaseOrder({
      purchaseOrderId: po.id,
      locationId: location.id,
      lines: [{ poLineId: poLine.id, acceptedQty: 10 }],
      receivedById: null,
    });

    const updated = await prisma.variant.findUnique({ where: { id: variant.id } });
    expect(updated.costCents).toBe(55000);
  });

  it("does NOT touch costCents when a receipt line accepts zero quantity (nothing actually received)", async () => {
    const before = await prisma.variant.findUnique({ where: { id: variant.id } });
    const po = await createSentPO(99999);
    const poLine = po.lines[0];

    await purchasingService.receivePurchaseOrder({
      purchaseOrderId: po.id,
      locationId: location.id,
      lines: [{ poLineId: poLine.id, acceptedQty: 0, damagedQty: 0 }],
      receivedById: null,
    });

    const after = await prisma.variant.findUnique({ where: { id: variant.id } });
    expect(after.costCents).toBe(before.costCents);
    expect(after.costCents).not.toBe(99999);
  });

  it("does NOT touch costCents when every received unit is damaged (acceptedQty 0, damagedQty > 0)", async () => {
    const before = await prisma.variant.findUnique({ where: { id: variant.id } });
    const po = await createSentPO(77777);
    const poLine = po.lines[0];

    await purchasingService.receivePurchaseOrder({
      purchaseOrderId: po.id,
      locationId: location.id,
      lines: [{ poLineId: poLine.id, acceptedQty: 0, damagedQty: 5 }],
      receivedById: null,
    });

    const after = await prisma.variant.findUnique({ where: { id: variant.id } });
    expect(after.costCents).toBe(before.costCents);
    expect(after.costCents).not.toBe(77777);

    const balance = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
    });
    expect(balance.quarantined).toBeGreaterThanOrEqual(5);
  });

  it("rejects receiving against a PO that isn't SENT_TO_VENDOR or PARTIALLY_RECEIVED", async () => {
    const po = await prisma.purchaseOrder.create({
      data: {
        poNumber: `PO-COST-SYNC-DRAFT-${Date.now()}`,
        status: "DRAFT",
        supplierId: supplier.id,
        locationId: location.id,
        lines: { create: [{ variantId: variant.id, skuSnapshot: variant.sku, expectedQty: 5, unitCostCents: 10000 }] },
      },
      include: { lines: true },
    });

    await expect(
      purchasingService.receivePurchaseOrder({
        purchaseOrderId: po.id,
        locationId: location.id,
        lines: [{ poLineId: po.lines[0].id, acceptedQty: 5 }],
        receivedById: null,
      })
    ).rejects.toThrow(/Cannot receive against a PO in status DRAFT/);
  });

  it("rejects a receipt that would push receivedQty past expectedQty (over-receive guard, unaffected by the pendingNote change)", async () => {
    const po = await createSentPO(10000, 5);
    const poLine = po.lines[0];

    await expect(
      purchasingService.receivePurchaseOrder({
        purchaseOrderId: po.id,
        locationId: location.id,
        lines: [{ poLineId: poLine.id, acceptedQty: 6 }],
        receivedById: null,
      })
    ).rejects.toThrow(/would exceed the expected quantity/);
  });

  it("still rejects an over-receive when approveExcess is set but the caller lacks canApproveExcess", async () => {
    const po = await createSentPO(10000, 5);
    const poLine = po.lines[0];

    await expect(
      purchasingService.receivePurchaseOrder({
        purchaseOrderId: po.id,
        locationId: location.id,
        lines: [{ poLineId: poLine.id, acceptedQty: 6, approveExcess: true }],
        receivedById: null,
        canApproveExcess: false,
      })
    ).rejects.toThrow(/would exceed the expected quantity/);
  });

  it("allows an over-receive only when both approveExcess and canApproveExcess are true, and raises expectedQty to match", async () => {
    const po = await createSentPO(10000, 5);
    const poLine = po.lines[0];

    await purchasingService.receivePurchaseOrder({
      purchaseOrderId: po.id,
      locationId: location.id,
      lines: [{ poLineId: poLine.id, acceptedQty: 7, approveExcess: true }],
      receivedById: null,
      canApproveExcess: true,
    });

    const updated = await prisma.pOLine.findUnique({ where: { id: poLine.id } });
    expect(updated.receivedQty).toBe(7);
    expect(updated.expectedQty).toBe(7);

    const auditEntry = await prisma.auditLog.findFirst({
      where: { action: "inventory.receive", entityType: "GoodsReceipt" },
      orderBy: { createdAt: "desc" },
    });
    expect(auditEntry).not.toBeNull();
    expect(auditEntry.metadata.excessApprovedLines).toEqual([
      { poLineId: poLine.id, previousExpectedQty: 5, newExpectedQty: 7 },
    ]);
  });

  it("persists damagedQty, receivedSkuOverride, differenceNotes, and photoUrls on the ReceiptLine", async () => {
    const po = await createSentPO(10000, 10);
    const poLine = po.lines[0];

    const receipt = await purchasingService.receivePurchaseOrder({
      purchaseOrderId: po.id,
      locationId: location.id,
      lines: [
        {
          poLineId: poLine.id,
          acceptedQty: 6,
          damagedQty: 2,
          differenceNotes: "2 units arrived with torn packaging",
          receivedSkuOverride: "WRONG-SKU-123",
          photoUrls: ["https://res.cloudinary.com/demo/image/upload/receiving/test.jpg"],
        },
      ],
      receivedById: null,
    });

    const receiptLine = await prisma.receiptLine.findFirst({ where: { goodsReceiptId: receipt.id } });
    expect(receiptLine.acceptedQty).toBe(6);
    expect(receiptLine.damagedQty).toBe(2);
    expect(receiptLine.differenceNotes).toBe("2 units arrived with torn packaging");
    expect(receiptLine.receivedSkuOverride).toBe("WRONG-SKU-123");
    expect(receiptLine.photoUrls).toEqual(["https://res.cloudinary.com/demo/image/upload/receiving/test.jpg"]);

    const balance = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
    });
    expect(balance.quarantined).toBeGreaterThanOrEqual(2);
  });

  it("writes an AuditLog entry for every receipt, even without an excess approval", async () => {
    const po = await createSentPO(10000, 3);
    const poLine = po.lines[0];

    const receipt = await purchasingService.receivePurchaseOrder({
      purchaseOrderId: po.id,
      locationId: location.id,
      lines: [{ poLineId: poLine.id, acceptedQty: 3 }],
      receivedById: null,
    });

    const auditEntry = await prisma.auditLog.findFirst({
      where: { action: "inventory.receive", entityType: "GoodsReceipt", entityId: receipt.id },
    });
    expect(auditEntry).not.toBeNull();
    expect(auditEntry.metadata.purchaseOrderId).toBe(po.id);
  });
});

describe("purchasing.service — receivePurchaseOrder pendingNote", () => {
  let supplier;
  let location;
  let product;
  let variant;

  beforeAll(async () => {
    supplier = await prisma.supplier.create({
      data: { name: `Pending Note Test Supplier ${Date.now()}` },
    });
    location = await prisma.location.create({
      data: { name: "Pending Note Test Warehouse", type: "WAREHOUSE", isActive: true },
    });
    product = await prisma.product.create({
      data: {
        name: `Pending Note Test Product ${Date.now()}`,
        slug: `pending-note-test-${Date.now()}`,
        status: "ACTIVE",
      },
    });
    variant = await prisma.variant.create({
      data: {
        productId: product.id,
        sku: `PENDING-NOTE-TEST-${Date.now()}`,
        name: "Default",
        priceCents: 50000,
        costCents: null,
      },
    });
  });

  afterAll(async () => {
    await prisma.priceHistory.deleteMany({ where: { variantId: variant.id } });
    await prisma.receiptLine.deleteMany({ where: { poLine: { variantId: variant.id } } });
    await prisma.goodsReceipt.deleteMany({ where: { purchaseOrder: { lines: { some: { variantId: variant.id } } } } });
    await prisma.pOLine.deleteMany({ where: { variantId: variant.id } });
    await prisma.purchaseOrder.deleteMany({ where: { supplierId: supplier.id } });
    await prisma.stockMovement.deleteMany({ where: { variantId: variant.id } });
    await prisma.stockBalance.deleteMany({ where: { variantId: variant.id } });
    await prisma.variant.delete({ where: { id: variant.id } });
    await prisma.product.delete({ where: { id: product.id } });
    await prisma.location.delete({ where: { id: location.id } });
    await prisma.supplier.delete({ where: { id: supplier.id } });
  });

  async function createSentPO(expectedQty) {
    const count = await prisma.purchaseOrder.count();
    return prisma.purchaseOrder.create({
      data: {
        poNumber: `PO-PENDING-NOTE-${count + 1}-${Date.now()}`,
        status: "SENT_TO_VENDOR",
        supplierId: supplier.id,
        locationId: location.id,
        lines: {
          create: [{ variantId: variant.id, skuSnapshot: variant.sku, expectedQty, unitCostCents: 1000 }],
        },
      },
      include: { lines: true },
    });
  }

  it("sets pendingNote on a line left short by a partial receipt", async () => {
    const po = await createSentPO(10);
    const poLine = po.lines[0];

    await purchasingService.receivePurchaseOrder({
      purchaseOrderId: po.id,
      locationId: location.id,
      lines: [{ poLineId: poLine.id, acceptedQty: 6, pendingNote: "remainder backordered" }],
      receivedById: null,
    });

    const updated = await prisma.pOLine.findUnique({ where: { id: poLine.id } });
    expect(updated.receivedQty).toBe(6);
    expect(updated.pendingNote).toBe("remainder backordered");
  });

  it("keeps the prior pendingNote when a later short receipt doesn't supply a new one", async () => {
    const po = await createSentPO(10);
    const poLine = po.lines[0];

    await purchasingService.receivePurchaseOrder({
      purchaseOrderId: po.id,
      locationId: location.id,
      lines: [{ poLineId: poLine.id, acceptedQty: 4, pendingNote: "first batch short" }],
      receivedById: null,
    });

    await purchasingService.receivePurchaseOrder({
      purchaseOrderId: po.id,
      locationId: location.id,
      lines: [{ poLineId: poLine.id, acceptedQty: 2 }],
      receivedById: null,
    });

    const updated = await prisma.pOLine.findUnique({ where: { id: poLine.id } });
    expect(updated.receivedQty).toBe(6);
    expect(updated.pendingNote).toBe("first batch short");
  });

  it("clears pendingNote once the line becomes fully received", async () => {
    const po = await createSentPO(10);
    const poLine = po.lines[0];

    await purchasingService.receivePurchaseOrder({
      purchaseOrderId: po.id,
      locationId: location.id,
      lines: [{ poLineId: poLine.id, acceptedQty: 7, pendingNote: "short this round" }],
      receivedById: null,
    });

    await purchasingService.receivePurchaseOrder({
      purchaseOrderId: po.id,
      locationId: location.id,
      lines: [{ poLineId: poLine.id, acceptedQty: 3 }],
      receivedById: null,
    });

    const updated = await prisma.pOLine.findUnique({ where: { id: poLine.id } });
    expect(updated.receivedQty).toBe(10);
    expect(updated.pendingNote).toBeNull();
  });
});

// Integration coverage for receivePurchaseOrder's call into
// inventoryService.allocateWaitingBackorders (see inventory.service.js and
// inventory.service.test.js's isolated unit coverage of that function) —
// confirms the full real-world path: a customer order confirms with a
// shortfall recorded as a WAITING BackorderAllocation (via reserveStock's
// allowBackorder), then receiving a PO for that same variant/location fills
// it automatically before any leftover becomes general available stock.
describe("purchasing.service — receivePurchaseOrder fills waiting backorders", () => {
  let supplier;
  let location;
  let product;
  let variant;
  const createdOrderIds = [];

  beforeAll(async () => {
    supplier = await prisma.supplier.create({ data: { name: `Backorder Fill Test Supplier ${Date.now()}` } });
    location = await prisma.location.create({ data: { name: "Backorder Fill Test Warehouse", type: "WAREHOUSE", isActive: true } });
    product = await prisma.product.create({
      data: { name: `Backorder Fill Test Product ${Date.now()}`, slug: `backorder-fill-test-${Date.now()}`, status: "ACTIVE" },
    });
    variant = await prisma.variant.create({
      data: { productId: product.id, sku: `BACKORDER-FILL-TEST-${Date.now()}`, name: "Default", priceCents: 50000 },
    });
  });

  afterAll(async () => {
    await prisma.backorderAllocation.deleteMany({ where: { variantId: variant.id } });
    await prisma.reservation.deleteMany({ where: { variantId: variant.id } });
    await prisma.order.deleteMany({ where: { id: { in: createdOrderIds } } });
    await prisma.priceHistory.deleteMany({ where: { variantId: variant.id } });
    await prisma.receiptLine.deleteMany({ where: { poLine: { variantId: variant.id } } });
    await prisma.goodsReceipt.deleteMany({ where: { purchaseOrder: { lines: { some: { variantId: variant.id } } } } });
    await prisma.pOLine.deleteMany({ where: { variantId: variant.id } });
    await prisma.purchaseOrder.deleteMany({ where: { supplierId: supplier.id } });
    await prisma.stockMovement.deleteMany({ where: { variantId: variant.id } });
    await prisma.stockBalance.deleteMany({ where: { variantId: variant.id } });
    await prisma.variant.delete({ where: { id: variant.id } });
    await prisma.product.delete({ where: { id: product.id } });
    await prisma.location.delete({ where: { id: location.id } });
    await prisma.supplier.delete({ where: { id: supplier.id } });
  });

  async function createFixtureOrder() {
    const order = await prisma.order.create({
      data: {
        orderNumber: `BACKORDER-FILL-ORDER-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
        channel: "ONLINE",
        status: "CONFIRMED",
        paymentStatus: "PAID",
        fulfillmentStatus: "RESERVED",
        subtotalCents: 50000,
        totalCents: 50000,
      },
    });
    createdOrderIds.push(order.id);
    return order;
  }

  it("fills a WAITING backorder on receipt before any leftover becomes general onHand", async () => {
    await prisma.stockBalance.upsert({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
      update: { onHand: 0, reserved: 0 },
      create: { variantId: variant.id, locationId: location.id, onHand: 0 },
    });

    const order = await createFixtureOrder();
    const { reservation, backorder } = await inventoryService.reserveStock({
      variantId: variant.id,
      locationId: location.id,
      quantity: 2,
      orderId: order.id,
      allowBackorder: true,
    });
    expect(reservation).toBeNull();
    expect(backorder.status).toBe("WAITING");

    const po = await prisma.purchaseOrder.create({
      data: {
        poNumber: `PO-BACKORDER-FILL-${Date.now()}`,
        status: "SENT_TO_VENDOR",
        supplierId: supplier.id,
        locationId: location.id,
        lines: {
          create: [{ variantId: variant.id, skuSnapshot: variant.sku, expectedQty: 5, unitCostCents: 10000 }],
        },
      },
      include: { lines: true },
    });

    await purchasingService.receivePurchaseOrder({
      purchaseOrderId: po.id,
      locationId: location.id,
      lines: [{ poLineId: po.lines[0].id, acceptedQty: 5 }],
      receivedById: null,
    });

    const updatedBackorder = await prisma.backorderAllocation.findUnique({ where: { id: backorder.id } });
    expect(updatedBackorder.status).toBe("ALLOCATED");
    expect(updatedBackorder.allocatedAt).not.toBeNull();

    const balance = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
    });
    // 5 received - 2 consumed by the backorder = 3 left as real available stock.
    expect(balance.onHand).toBe(3);
    expect(balance.reserved).toBe(0);

    const saleMovement = await prisma.stockMovement.findFirst({
      where: { variantId: variant.id, locationId: location.id, type: "SALE", referenceId: order.id },
    });
    expect(saleMovement).not.toBeNull();
    expect(saleMovement.quantity).toBe(2);

    const receiptMovement = await prisma.stockMovement.findFirst({
      where: { variantId: variant.id, locationId: location.id, type: "RECEIPT" },
    });
    expect(receiptMovement.quantity).toBe(5);
  });
});
