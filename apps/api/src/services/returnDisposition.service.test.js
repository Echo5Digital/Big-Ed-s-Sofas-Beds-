const { prisma } = require("@big-eds/database");
const posService = require("./pos.service");
const posReturnsService = require("./posReturns.service");
const returnDispositionService = require("./returnDisposition.service");

// Same conventions as posReturns.service.test.js: runs against the real dev
// database, each test creates its own fixtures and cleans up after itself.
// Covers the return-disposition gap: a DAMAGED/QUARANTINED/
// REQUIRES_INSPECTION return previously had no next step once it landed in
// quarantine. These tests confirm each real disposition's stock effect,
// that a SELLABLE return never needs one (RESTOCKED immediately), and that
// a line can only be resolved once.
describe("returnDisposition.service", () => {
  let location;
  let register;
  let category;
  let product;
  const createdVariantIds = [];

  beforeAll(async () => {
    category = await prisma.category.create({
      data: { name: "Disposition Test Category", slug: `disposition-test-category-${Date.now()}` },
    });
    location = await prisma.location.create({ data: { name: "Disposition Test Showroom", type: "SHOWROOM" } });
    register = await prisma.register.create({
      data: { name: "Disposition Test Register", locationId: location.id, isActive: true },
    });
    product = await prisma.product.create({
      data: { name: "Disposition Test Sofa", slug: `disposition-test-sofa-${Date.now()}`, status: "ACTIVE", categoryId: category.id },
    });
  });

  afterAll(async () => {
    await prisma.returnLine.deleteMany({ where: { variantId: { in: createdVariantIds } } });
    await prisma.returnTransaction.deleteMany({ where: { registerSessionId: { in: await sessionIds() } } });
    await prisma.cashMovement.deleteMany({ where: { registerSession: { registerId: register.id } } });
    await prisma.receipt.deleteMany({ where: { registerSession: { registerId: register.id } } });
    await prisma.registerSession.deleteMany({ where: { registerId: register.id } });
    await prisma.register.delete({ where: { id: register.id } });

    const orders = await prisma.order.findMany({ where: { lines: { some: { variantId: { in: createdVariantIds } } } } });
    for (const order of orders) {
      await prisma.refund.deleteMany({ where: { orderId: order.id } });
      await prisma.payment.deleteMany({ where: { orderId: order.id } });
      await prisma.orderLine.deleteMany({ where: { orderId: order.id } });
      await prisma.order.delete({ where: { id: order.id } }).catch(() => {});
    }
    await prisma.priceHistory.deleteMany({ where: { variantId: { in: createdVariantIds } } });
    await prisma.stockMovement.deleteMany({ where: { variantId: { in: createdVariantIds } } });
    await prisma.reservation.deleteMany({ where: { variantId: { in: createdVariantIds } } });
    await prisma.stockBalance.deleteMany({ where: { variantId: { in: createdVariantIds } } });
    await prisma.variant.deleteMany({ where: { id: { in: createdVariantIds } } });
    await prisma.product.delete({ where: { id: product.id } });
    await prisma.location.delete({ where: { id: location.id } });
    await prisma.category.delete({ where: { id: category.id } });
  });

  async function sessionIds() {
    const sessions = await prisma.registerSession.findMany({ where: { registerId: register.id }, select: { id: true } });
    return sessions.map((s) => s.id);
  }

  afterEach(async () => {
    const openSession = await prisma.registerSession.findFirst({
      where: { registerId: register.id, status: "OPEN" },
    });
    if (openSession) {
      await posService.closeRegister({ registerSessionId: openSession.id, closingCashCents: 0 });
    }
  });

  // A fresh Variant per call (not one shared fixture) — APPROVED_CLEARANCE_SALE
  // permanently marks down whatever variant it resolves against, which would
  // otherwise leak into every later test's ringSale() call: its cost-floor
  // guard compares the live catalog price against costCents and rejects the
  // sale once a prior test's clearance markdown has pushed price below cost.
  async function createVariant() {
    const v = await prisma.variant.create({
      data: {
        productId: product.id,
        sku: `DISPOSITION-TEST-${Date.now()}-${Math.floor(Math.random() * 1e6)}`,
        name: "Default",
        priceCents: 40000,
        costCents: 20000,
        taxRatePercent: 0,
      },
    });
    createdVariantIds.push(v.id);
    return v;
  }

  async function seedStock(v, quantity) {
    await prisma.stockBalance.upsert({
      where: { variantId_locationId: { variantId: v.id, locationId: location.id } },
      update: { onHand: quantity, reserved: 0, quarantined: 0 },
      create: { variantId: v.id, locationId: location.id, onHand: quantity },
    });
  }

  // Returns { line, variant } — createReturn's own return value doesn't
  // include returnTransaction.lines, so the line is re-fetched here.
  async function createQuarantinedReturn(condition) {
    const variant = await createVariant();
    await seedStock(variant, 10);
    const session = await posService.openRegister({ registerId: register.id, openingCashCents: 0 });
    const sale = await posService.ringSale({
      registerSessionId: session.id,
      lines: [{ variantId: variant.id, quantity: 1 }],
      payments: [{ method: "CASH", amountCents: variant.priceCents }],
      performedById: null,
    });

    const result = await posReturnsService.createReturn({
      orderId: sale.order.id,
      registerSessionId: session.id,
      lines: [{ orderLineId: sale.order.lines[0].id, quantity: 1, condition, reasonCode: "DAMAGED_PRODUCT" }],
      refundMethod: "CASH",
      performedById: null,
    });

    const line = await prisma.returnLine.findFirst({
      where: { returnTransactionId: result.returnTransaction.id },
      include: { variant: true },
    });
    return { line, variant };
  }

  it("a SELLABLE return is stamped RESTOCKED immediately — no disposition decision needed", async () => {
    const variant = await createVariant();
    await seedStock(variant, 10);
    const session = await posService.openRegister({ registerId: register.id, openingCashCents: 0 });
    const sale = await posService.ringSale({
      registerSessionId: session.id,
      lines: [{ variantId: variant.id, quantity: 1 }],
      payments: [{ method: "CASH", amountCents: variant.priceCents }],
      performedById: null,
    });
    const result = await posReturnsService.createReturn({
      orderId: sale.order.id,
      registerSessionId: session.id,
      lines: [{ orderLineId: sale.order.lines[0].id, quantity: 1, condition: "SELLABLE", reasonCode: "CUSTOMER_CHANGED_MIND" }],
      refundMethod: "CASH",
      performedById: null,
    });
    const line = await prisma.returnLine.findFirst({ where: { returnTransactionId: result.returnTransaction.id } });
    expect(line.disposition).toBe("RESTOCKED");
    expect(line.locationId).toBe(location.id);
  });

  it("a DAMAGED return lands in quarantine with disposition PENDING and a stamped location", async () => {
    const { line, variant } = await createQuarantinedReturn("DAMAGED");
    expect(line.disposition).toBe("PENDING");
    expect(line.locationId).toBe(location.id);

    const balance = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
    });
    expect(balance.quarantined).toBeGreaterThanOrEqual(1);
  });

  it("RETURN_TO_VENDOR permanently removes the quantity from quarantined and writes a StockMovement", async () => {
    const { line, variant } = await createQuarantinedReturn("DAMAGED");
    const balanceBefore = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
    });

    const resolved = await returnDispositionService.resolveDisposition({
      returnLineId: line.id,
      disposition: "RETURN_TO_VENDOR",
      decidedById: null,
    });
    expect(resolved.disposition).toBe("RETURN_TO_VENDOR");
    expect(resolved.dispositionAt).not.toBeNull();

    const balanceAfter = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
    });
    expect(balanceAfter.quarantined).toBe(balanceBefore.quarantined - 1);
    expect(balanceAfter.onHand).toBe(balanceBefore.onHand);

    const movement = await prisma.stockMovement.findFirst({
      where: { referenceType: "ReturnLine", referenceId: line.id, type: "RETURN_TO_VENDOR" },
    });
    expect(movement).not.toBeNull();
    expect(movement.quantity).toBe(1);
  });

  it("WRITE_OFF permanently removes the quantity from quarantined", async () => {
    const { line, variant } = await createQuarantinedReturn("QUARANTINED");
    const balanceBefore = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
    });

    await returnDispositionService.resolveDisposition({ returnLineId: line.id, disposition: "WRITE_OFF", decidedById: null });

    const balanceAfter = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
    });
    expect(balanceAfter.quarantined).toBe(balanceBefore.quarantined - 1);
    expect(balanceAfter.onHand).toBe(balanceBefore.onHand);
  });

  it("REPAIR leaves the quantity in quarantined — only the disposition/notes change", async () => {
    const { line, variant } = await createQuarantinedReturn("REQUIRES_INSPECTION");
    const balanceBefore = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
    });

    const resolved = await returnDispositionService.resolveDisposition({
      returnLineId: line.id,
      disposition: "REPAIR",
      dispositionNotes: "sent to upholstery shop",
      decidedById: null,
    });
    expect(resolved.disposition).toBe("REPAIR");
    expect(resolved.dispositionNotes).toBe("sent to upholstery shop");

    const balanceAfter = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
    });
    expect(balanceAfter.quarantined).toBe(balanceBefore.quarantined);

    const movement = await prisma.stockMovement.findFirst({
      where: { referenceType: "ReturnLine", referenceId: line.id },
    });
    expect(movement).toBeNull();
  });

  it("APPROVED_CLEARANCE_SALE moves the quantity to onHand and marks down the variant's price", async () => {
    const { line, variant } = await createQuarantinedReturn("DAMAGED");
    const balanceBefore = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
    });

    const resolved = await returnDispositionService.resolveDisposition({
      returnLineId: line.id,
      disposition: "APPROVED_CLEARANCE_SALE",
      clearancePriceCents: 15000,
      decidedById: null,
    });
    expect(resolved.disposition).toBe("APPROVED_CLEARANCE_SALE");
    expect(resolved.clearancePriceCents).toBe(15000);

    const balanceAfter = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
    });
    expect(balanceAfter.quarantined).toBe(balanceBefore.quarantined - 1);
    expect(balanceAfter.onHand).toBe(balanceBefore.onHand + 1);

    const updatedVariant = await prisma.variant.findUnique({ where: { id: variant.id } });
    expect(updatedVariant.priceCents).toBe(15000);
    expect(updatedVariant.compareAtCents).toBe(40000);

    const movement = await prisma.stockMovement.findFirst({
      where: { referenceType: "ReturnLine", referenceId: line.id, type: "CLEARANCE_RELEASE" },
    });
    expect(movement).not.toBeNull();

    const auditEntry = await prisma.auditLog.findFirst({
      where: { action: "return.disposition.resolve", entityType: "ReturnLine", entityId: line.id },
    });
    expect(auditEntry).not.toBeNull();
  });

  it("rejects APPROVED_CLEARANCE_SALE without a clearance price", async () => {
    const { line } = await createQuarantinedReturn("DAMAGED");
    await expect(
      returnDispositionService.resolveDisposition({ returnLineId: line.id, disposition: "APPROVED_CLEARANCE_SALE", decidedById: null })
    ).rejects.toThrow(/clearance price is required/);
  });

  it("rejects resolving a return line that's already been resolved", async () => {
    const { line } = await createQuarantinedReturn("DAMAGED");
    await returnDispositionService.resolveDisposition({ returnLineId: line.id, disposition: "WRITE_OFF", decidedById: null });

    await expect(
      returnDispositionService.resolveDisposition({ returnLineId: line.id, disposition: "WRITE_OFF", decidedById: null })
    ).rejects.toThrow(/already been resolved/);
  });
});
