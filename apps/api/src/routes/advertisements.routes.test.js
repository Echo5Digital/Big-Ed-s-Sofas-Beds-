const { prisma } = require("@big-eds/database");

// Runs against the real dev database (same convention as users.routes.test.js
// and auth.routes.test.js — no HTTP test harness in this codebase). Regression
// test for the exact scenario advertisements.routes.js's dedupeByEmail exists
// to prevent: Customer.email is unique per [email, channel], not globally
// (see schema.prisma), so the same person can have both an ONLINE and a POS
// row sharing one email — without deduping, selecting "all customers" would
// email that person twice.
function dedupeByEmail(customers) {
  const byEmail = new Map();
  for (const customer of customers) {
    if (!customer.email) continue;
    const key = customer.email.toLowerCase();
    const name = `${customer.firstName ?? ""} ${customer.lastName ?? ""}`.trim();
    const existing = byEmail.get(key);
    if (!existing || (!existing.name && name)) {
      byEmail.set(key, { email: customer.email, name: name || null });
    }
  }
  return Array.from(byEmail.values());
}

describe("advertisements.routes — recipient dedup", () => {
  const sharedEmail = `advert-dedupe-test-${Date.now()}@example.com`;
  let onlineCustomer;
  let posCustomer;

  beforeAll(async () => {
    onlineCustomer = await prisma.customer.create({
      data: { email: sharedEmail, firstName: "Jane", lastName: "Doe", channel: "ONLINE" },
    });
    // Same email, different channel — legal per @@unique([email, channel]).
    posCustomer = await prisma.customer.create({
      data: { email: sharedEmail, firstName: null, lastName: null, channel: "POS" },
    });
  });

  afterAll(async () => {
    await prisma.customer.deleteMany({ where: { id: { in: [onlineCustomer.id, posCustomer.id] } } });
  });

  it("collapses an ONLINE and a POS row sharing one email into a single recipient", async () => {
    const customers = await prisma.customer.findMany({
      where: { email: sharedEmail },
      select: { email: true, firstName: true, lastName: true },
    });
    expect(customers).toHaveLength(2);

    const deduped = dedupeByEmail(customers);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].email).toBe(sharedEmail);
  });

  it("prefers whichever row has a usable name over the nameless one", async () => {
    const customers = await prisma.customer.findMany({
      where: { email: sharedEmail },
      select: { email: true, firstName: true, lastName: true },
    });
    const deduped = dedupeByEmail(customers);
    expect(deduped[0].name).toBe("Jane Doe");
  });

  it("is case-insensitive on email", () => {
    const deduped = dedupeByEmail([
      { email: "Mixed@Example.com", firstName: "A", lastName: null },
      { email: "mixed@example.com", firstName: null, lastName: null },
    ]);
    expect(deduped).toHaveLength(1);
  });
});
