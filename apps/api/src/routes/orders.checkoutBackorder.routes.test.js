const request = require("supertest");
const { prisma } = require("@big-eds/database");
const { createApp } = require("../app");

// Runs against the real dev database (same conventions as
// orders.routes.test.js) — no Square call happens on POST /checkout itself
// (only /checkout/:id/pay calls Square), so this is a plain HTTP-level test
// with no payment-processor mocking needed.
//
// Covers the behavior change in orders.routes.js: a checkout line that
// can't be fully reserved no longer cancels the whole order (the old
// "out of stock" 409). It confirms exactly like a fully in-stock order —
// see inventory.service.js's reserveStock({ allowBackorder: true }) — and
// the shortfall is recorded internally as a BackorderAllocation.
describe("orders.routes — POST /checkout backorder behavior", () => {
  const app = createApp();
  let warehouse;
  let category;
  let product;
  let variant;

  beforeAll(async () => {
    warehouse = await prisma.location.findFirst({ where: { type: "WAREHOUSE", isActive: true } });
    category = await prisma.category.create({
      data: { name: "Checkout Backorder Test Category", slug: `checkout-backorder-test-category-${Date.now()}` },
    });
    product = await prisma.product.create({
      data: { name: "Checkout Backorder Test Sofa", slug: `checkout-backorder-test-sofa-${Date.now()}`, status: "ACTIVE", categoryId: category.id },
    });
    variant = await prisma.variant.create({
      data: { productId: product.id, sku: `CHECKOUT-BACKORDER-${Date.now()}`, name: "Default", priceCents: 50000, taxRatePercent: 0 },
    });
  });

  afterAll(async () => {
    const orders = await prisma.order.findMany({ where: { lines: { some: { variantId: variant.id } } } });
    const customerIds = [...new Set(orders.map((o) => o.customerId).filter(Boolean))];
    for (const order of orders) {
      await prisma.backorderAllocation.deleteMany({ where: { orderId: order.id } });
      await prisma.payment.deleteMany({ where: { orderId: order.id } });
      await prisma.reservation.deleteMany({ where: { orderId: order.id } });
      await prisma.orderLine.deleteMany({ where: { orderId: order.id } });
      await prisma.order.delete({ where: { id: order.id } });
    }
    if (customerIds.length) {
      await prisma.customer.deleteMany({ where: { id: { in: customerIds } } });
    }
    await prisma.stockMovement.deleteMany({ where: { variantId: variant.id } });
    await prisma.stockBalance.deleteMany({ where: { variantId: variant.id } });
    await prisma.variant.delete({ where: { id: variant.id } });
    await prisma.product.delete({ where: { id: product.id } });
    await prisma.category.delete({ where: { id: category.id } });
    await prisma.$disconnect();
  }, 30000);

  function checkoutPayload(lines) {
    return {
      lines,
      fulfillmentMethod: "PICKUP",
      customer: {
        email: `checkout-backorder-test-${Date.now()}@test.local`,
        firstName: "Backorder",
        lastName: "Tester",
      },
    };
  }

  async function seedStock(onHand) {
    await prisma.stockBalance.upsert({
      where: { variantId_locationId: { variantId: variant.id, locationId: warehouse.id } },
      update: { onHand, reserved: 0 },
      create: { variantId: variant.id, locationId: warehouse.id, onHand },
    });
  }

  it("confirms the order even with zero stock — no 409, identical response shape to an in-stock checkout", async () => {
    await seedStock(0);

    const res = await request(app).post("/api/checkout").send(checkoutPayload([{ variantId: variant.id, quantity: 2 }]));

    expect(res.status).toBe(201);
    expect(res.body.order.status).toBe("CONFIRMED");
    expect(res.body.order.fulfillmentStatus).toBe("RESERVED");
    expect(res.body.paymentId).toBeDefined();
    expect(res.body.amountCents).toBe(res.body.order.totalCents);

    const backorder = await prisma.backorderAllocation.findFirst({ where: { orderId: res.body.order.id } });
    expect(backorder).not.toBeNull();
    expect(backorder.status).toBe("WAITING");
    expect(backorder.quantity).toBe(2);

    const balance = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: warehouse.id } },
    });
    expect(balance.reserved).toBe(0);
  });

  it("partially reserves and backorders the rest when only some stock is available", async () => {
    await seedStock(1);

    const res = await request(app).post("/api/checkout").send(checkoutPayload([{ variantId: variant.id, quantity: 3 }]));

    expect(res.status).toBe(201);
    expect(res.body.order.status).toBe("CONFIRMED");

    const reservation = await prisma.reservation.findFirst({ where: { orderId: res.body.order.id, status: "ACTIVE" } });
    expect(reservation.quantity).toBe(1);

    const backorder = await prisma.backorderAllocation.findFirst({ where: { orderId: res.body.order.id } });
    expect(backorder.quantity).toBe(2);

    const balance = await prisma.stockBalance.findUnique({
      where: { variantId_locationId: { variantId: variant.id, locationId: warehouse.id } },
    });
    expect(balance.reserved).toBe(1);
  });

  it("creates no backorder when stock fully covers the order (unchanged in-stock path)", async () => {
    await seedStock(10);

    const res = await request(app).post("/api/checkout").send(checkoutPayload([{ variantId: variant.id, quantity: 2 }]));

    expect(res.status).toBe(201);
    const backorder = await prisma.backorderAllocation.findFirst({ where: { orderId: res.body.order.id } });
    expect(backorder).toBeNull();

    const reservation = await prisma.reservation.findFirst({ where: { orderId: res.body.order.id, status: "ACTIVE" } });
    expect(reservation.quantity).toBe(2);
  });
});
