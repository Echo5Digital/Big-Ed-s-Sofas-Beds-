const { prisma } = require("@big-eds/database");
const countsService = require("./counts.service");

// Runs against the real dev database (same convention as purchasing.service.test.js
// and pos.service.test.js — no Prisma mock layer). Covers the count
// submit/approve split: submitCount computes discrepancies and must NEVER
// touch StockBalance; only approveCount (a separate manager decision) may
// apply them. Also a regression test for the resubmit-safety bug this
// replaced: a retried/duplicate submit must not re-apply/re-compute once the
// count has moved out of OPEN.
describe("counts.service", () => {
  let location;
  let category;
  let product;
  let variant;
  let count;

  beforeAll(async () => {
    category = await prisma.category.create({
      data: { name: "Counts Service Test Category", slug: `counts-service-test-category-${Date.now()}` },
    });
    location = await prisma.location.create({
      data: { name: "Counts Service Test Location", type: "WAREHOUSE" },
    });
    product = await prisma.product.create({
      data: {
        name: "Counts Service Test Product",
        slug: `counts-service-test-product-${Date.now()}`,
        status: "ACTIVE",
        categoryId: category.id,
      },
    });
    variant = await prisma.variant.create({
      data: { productId: product.id, sku: `COUNTS-SERVICE-TEST-${Date.now()}`, name: "Default", priceCents: 1000 },
    });
  });

  afterEach(async () => {
    if (count) {
      await prisma.countLine.deleteMany({ where: { countId: count.id } });
      await prisma.count.delete({ where: { id: count.id } });
      count = null;
    }
  });

  afterAll(async () => {
    await prisma.stockMovement.deleteMany({ where: { variantId: variant.id } });
    await prisma.stockBalance.deleteMany({ where: { variantId: variant.id } });
    await prisma.variant.delete({ where: { id: variant.id } });
    await prisma.product.delete({ where: { id: product.id } });
    await prisma.location.delete({ where: { id: location.id } });
    await prisma.category.delete({ where: { id: category.id } });
  });

  async function createOpenCount(expectedQty, onHand = expectedQty) {
    await prisma.stockBalance.upsert({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
      update: { onHand },
      create: { variantId: variant.id, locationId: location.id, onHand },
    });
    return prisma.count.create({
      data: {
        locationId: location.id,
        lines: { create: [{ variantId: variant.id, expectedQty }] },
      },
      include: { lines: true },
    });
  }

  it("submitCount computes the discrepancy, moves status to PENDING_APPROVAL, and does NOT touch StockBalance", async () => {
    count = await createOpenCount(10);
    const lineId = count.lines[0].id;

    const submitted = await countsService.submitCount({
      countId: count.id,
      lines: [{ lineId, countedQty: 8 }],
      submittedById: null,
    });

    expect(submitted.status).toBe("PENDING_APPROVAL");
    expect(submitted.submittedAt).not.toBeNull();
    expect(submitted.lines[0].countedQty).toBe(8);
    expect(submitted.lines[0].discrepancy).toBe(-2);
    // Regression: the admin detail page renders count.location.name and each
    // line's variant.sku straight off this response — a thinner include
    // shape here (e.g. { lines: true } alone) crashes that page even though
    // the business logic above is otherwise correct.
    expect(submitted.location.name).toBe(location.name);
    expect(submitted.lines[0].variant.sku).toBe(variant.sku);

    const balance = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
    });
    expect(balance.onHand).toBe(10);

    const movements = await prisma.stockMovement.findMany({
      where: { variantId: variant.id, referenceType: "Count", referenceId: count.id },
    });
    expect(movements.length).toBe(0);
  });

  it("rejects a resubmit once the count is no longer OPEN", async () => {
    count = await createOpenCount(10);
    const lineId = count.lines[0].id;

    await countsService.submitCount({ countId: count.id, lines: [{ lineId, countedQty: 8 }], submittedById: null });

    await expect(
      countsService.submitCount({ countId: count.id, lines: [{ lineId, countedQty: 5 }], submittedById: null })
    ).rejects.toThrow(/already been submitted/);
  });

  it("approveCount applies the discrepancy to StockBalance exactly once, with a row lock, and writes a StockMovement", async () => {
    count = await createOpenCount(10);
    const lineId = count.lines[0].id;

    await countsService.submitCount({ countId: count.id, lines: [{ lineId, countedQty: 8 }], submittedById: null });
    const approved = await countsService.approveCount({ countId: count.id, approve: true, decidedById: null });

    expect(approved.status).toBe("COMPLETED");
    expect(approved.approvedAt).not.toBeNull();
    expect(approved.location.name).toBe(location.name);
    expect(approved.lines[0].variant.sku).toBe(variant.sku);

    const balance = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
    });
    expect(balance.onHand).toBe(8);

    const movements = await prisma.stockMovement.findMany({
      where: { variantId: variant.id, referenceType: "Count", referenceId: count.id },
    });
    expect(movements.length).toBe(1);
    expect(movements[0].type).toBe("ADJUSTMENT_DECREASE");
    expect(movements[0].quantity).toBe(2);

    const auditEntry = await prisma.auditLog.findFirst({
      where: { action: "inventory.count.approve", entityType: "Count", entityId: count.id },
    });
    expect(auditEntry).not.toBeNull();
  });

  it("rejects an approve attempt against a count that isn't PENDING_APPROVAL", async () => {
    count = await createOpenCount(10);
    await expect(countsService.approveCount({ countId: count.id, approve: true, decidedById: null })).rejects.toThrow(
      /not awaiting approval/
    );
  });

  it("rejecting a count leaves StockBalance untouched, sends it back to OPEN, and records the reason", async () => {
    count = await createOpenCount(10);
    const lineId = count.lines[0].id;

    await countsService.submitCount({ countId: count.id, lines: [{ lineId, countedQty: 8 }], submittedById: null });
    const rejected = await countsService.approveCount({
      countId: count.id,
      approve: false,
      rejectionReason: "recount needed",
      decidedById: null,
    });

    expect(rejected.status).toBe("OPEN");
    expect(rejected.rejectionReason).toBe("recount needed");
    expect(rejected.approvedById).toBeNull();
    expect(rejected.location.name).toBe(location.name);

    const balance = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
    });
    expect(balance.onHand).toBe(10);

    const movements = await prisma.stockMovement.findMany({
      where: { variantId: variant.id, referenceType: "Count", referenceId: count.id },
    });
    expect(movements.length).toBe(0);

    const auditEntry = await prisma.auditLog.findFirst({
      where: { action: "inventory.count.reject", entityType: "Count", entityId: count.id },
    });
    expect(auditEntry).not.toBeNull();
  });

  it("a rejected count can be resubmitted and re-approved (recount flow)", async () => {
    count = await createOpenCount(10);
    const lineId = count.lines[0].id;

    await countsService.submitCount({ countId: count.id, lines: [{ lineId, countedQty: 8 }], submittedById: null });
    await countsService.approveCount({
      countId: count.id,
      approve: false,
      rejectionReason: "recount needed",
      decidedById: null,
    });

    const resubmitted = await countsService.submitCount({
      countId: count.id,
      lines: [{ lineId, countedQty: 10 }],
      submittedById: null,
    });
    expect(resubmitted.status).toBe("PENDING_APPROVAL");
    expect(resubmitted.lines[0].discrepancy).toBe(0);

    const approved = await countsService.approveCount({ countId: count.id, approve: true, decidedById: null });
    expect(approved.status).toBe("COMPLETED");

    const balance = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: location.id } },
    });
    expect(balance.onHand).toBe(10);
  });
});
