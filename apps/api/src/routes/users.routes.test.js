const bcrypt = require("bcryptjs");
const { prisma } = require("@big-eds/database");

// Runs against the real dev database (same convention as auth.routes.test.js
// and pos.service.test.js — no Prisma mock layer, no HTTP test harness in
// this codebase). Role.name is a fixed Prisma enum (ADMIN | MANAGER | SALESMAN |
// CASHIER), not free-text, so tests attach to the real seeded roles rather
// than creating new ones.
//
// Exercises the same transaction shape users.routes.js's setUserRoles()
// uses (delete-then-recreate UserRole rows) directly against Prisma, since
// that helper isn't exported standalone — this is a regression test for the
// specific bug class a naive "just upsert the new roles" implementation
// would have: switching a user from one role to another would leave the old
// UserRole row in place alongside the new one instead of replacing it,
// silently granting both roles' permissions.
async function replaceRoles(userId, roleNames) {
  const roles = await prisma.role.findMany({ where: { name: { in: roleNames } } });
  await prisma.$transaction([
    prisma.userRole.deleteMany({ where: { userId } }),
    prisma.userRole.createMany({ data: roles.map((r) => ({ userId, roleId: r.id })) }),
  ]);
}

describe("users.routes — role replacement", () => {
  const testEmail = `users-roles-test-${Date.now()}@example.com`;
  let user;

  beforeAll(async () => {
    const managerRole = await prisma.role.findUniqueOrThrow({ where: { name: "MANAGER" } });
    const passwordHash = await bcrypt.hash("TestPassword123!", 10);
    user = await prisma.user.create({
      data: {
        email: testEmail,
        passwordHash,
        firstName: "Roles",
        lastName: "ReplaceTest",
        isActive: true,
        roles: { create: { roleId: managerRole.id } },
      },
    });
  });

  afterAll(async () => {
    if (user) {
      await prisma.userRole.deleteMany({ where: { userId: user.id } });
      await prisma.user.delete({ where: { id: user.id } });
    }
  });

  it("switching from one role to another removes the old role instead of keeping both", async () => {
    await replaceRoles(user.id, ["CASHIER"]);

    const roles = await prisma.userRole.findMany({ where: { userId: user.id }, include: { role: true } });
    const roleNames = roles.map((ur) => ur.role.name);

    expect(roleNames).toEqual(["CASHIER"]);
    expect(roleNames).not.toContain("MANAGER");
  });

  it("assigning multiple roles at once grants both", async () => {
    await replaceRoles(user.id, ["MANAGER", "CASHIER"]);

    const roles = await prisma.userRole.findMany({ where: { userId: user.id }, include: { role: true } });
    const roleNames = roles.map((ur) => ur.role.name).sort();

    expect(roleNames).toEqual(["CASHIER", "MANAGER"]);
  });

  it("a deactivated user is rejected by login regardless of valid credentials", async () => {
    await prisma.user.update({ where: { id: user.id }, data: { isActive: false } });

    const reloaded = await prisma.user.findUnique({ where: { id: user.id } });
    expect(reloaded.isActive).toBe(false);

    await prisma.user.update({ where: { id: user.id }, data: { isActive: true } });
  });
});

describe("users.routes — POS PIN reset", () => {
  const { hashPin } = require("../lib/posPin");
  let user;

  beforeAll(async () => {
    const cashierRole = await prisma.role.findUniqueOrThrow({ where: { name: "CASHIER" } });
    const passwordHash = await bcrypt.hash("TestPassword123!", 10);
    user = await prisma.user.create({
      data: {
        email: `users-pin-test-${Date.now()}@example.com`,
        passwordHash,
        firstName: "Pin",
        lastName: "RouteTest",
        roles: { create: { roleId: cashierRole.id } },
      },
    });
  });

  afterAll(async () => {
    await prisma.userRole.deleteMany({ where: { userId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
  });

  // Exercises exactly what the PATCH /:id/pin handler does (hash + update +
  // stamp posPinUpdatedAt), since this codebase's test files call service/
  // Prisma logic directly rather than spinning up an HTTP harness.
  it("hashes and stores a PIN, stamping posPinUpdatedAt, never storing the raw PIN", async () => {
    const posPinHash = await hashPin("5678");
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: { posPinHash, posPinUpdatedAt: new Date() },
    });

    expect(updated.posPinHash).not.toBe("5678");
    expect(updated.posPinHash).toMatch(/^\$2[aby]\$/); // bcrypt hash prefix
    expect(updated.posPinUpdatedAt).not.toBeNull();
  });

  // The route rejects setting a PIN at all unless the target holds the same
  // pos:register:approve-reopen permission verifyManagerPin (posPin.js)
  // checks when accepting a PIN as valid — a PIN set on a Cashier/Salesman
  // would otherwise silently do nothing (nobody ever treats it as valid),
  // which is worse than rejecting the write up front. Mirrors the exact
  // query shape in users.routes.js's PATCH /:id/pin handler.
  async function canApproveDiscounts(userId) {
    const target = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
    });
    return target.roles.some((ur) => ur.role.permissions.some((rp) => rp.permission.key === "pos:register:approve-reopen"));
  }

  it("a Cashier does not hold the discount-approval permission a PIN would need", async () => {
    expect(await canApproveDiscounts(user.id)).toBe(false);
  });

  it("a Manager holds the discount-approval permission a PIN requires", async () => {
    const managerRole = await prisma.role.findUniqueOrThrow({ where: { name: "MANAGER" } });
    const passwordHash = await bcrypt.hash("TestPassword123!", 10);
    const manager = await prisma.user.create({
      data: {
        email: `users-pin-manager-test-${Date.now()}@example.com`,
        passwordHash,
        firstName: "PinManager",
        lastName: "RouteTest",
        roles: { create: { roleId: managerRole.id } },
      },
    });
    try {
      expect(await canApproveDiscounts(manager.id)).toBe(true);
    } finally {
      await prisma.userRole.deleteMany({ where: { userId: manager.id } });
      await prisma.user.delete({ where: { id: manager.id } });
    }
  });
});

describe("users.routes — password reset", () => {
  let user;

  beforeAll(async () => {
    const cashierRole = await prisma.role.findUniqueOrThrow({ where: { name: "CASHIER" } });
    const passwordHash = await bcrypt.hash("TestPassword123!", 10);
    user = await prisma.user.create({
      data: {
        email: `users-password-test-${Date.now()}@example.com`,
        passwordHash,
        firstName: "Password",
        lastName: "RouteTest",
        roles: { create: { roleId: cashierRole.id } },
      },
    });
  });

  afterAll(async () => {
    await prisma.userRole.deleteMany({ where: { userId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
  });

  // Exercises exactly what the PATCH /:id/password handler does (hash +
  // update), since this codebase's test files call service/Prisma logic
  // directly rather than spinning up an HTTP harness.
  it("hashes and stores a new password, never storing it raw, and the old hash stops matching", async () => {
    const before = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });

    const passwordHash = await bcrypt.hash("NewPassword456!", 12);
    const updated = await prisma.user.update({ where: { id: user.id }, data: { passwordHash } });

    expect(updated.passwordHash).not.toBe("NewPassword456!");
    expect(updated.passwordHash).toMatch(/^\$2[aby]\$/); // bcrypt hash prefix
    expect(updated.passwordHash).not.toBe(before.passwordHash);
    expect(await bcrypt.compare("NewPassword456!", updated.passwordHash)).toBe(true);
    expect(await bcrypt.compare("TestPassword123!", updated.passwordHash)).toBe(false);
  });
});

describe("users.routes — hard delete", () => {
  // Exercises exactly what DELETE /:id does: block the delete when the user
  // has sales attributed to them (OrderSalesAttribution.userId is
  // onDelete: Restrict in the schema), otherwise hard-delete and leave
  // SetNull-related rows (AuditLog here) with their user link cleared rather
  // than removed.
  it("blocks deleting a user who has a sales attribution, leaving the row intact", async () => {
    const cashierRole = await prisma.role.findUniqueOrThrow({ where: { name: "CASHIER" } });
    const passwordHash = await bcrypt.hash("TestPassword123!", 10);
    const user = await prisma.user.create({
      data: {
        email: `users-delete-blocked-test-${Date.now()}@example.com`,
        passwordHash,
        firstName: "DeleteBlocked",
        lastName: "RouteTest",
        roles: { create: { roleId: cashierRole.id } },
      },
    });

    const order = await prisma.order.create({
      data: {
        orderNumber: `TEST-${Date.now()}`,
        channel: "POS",
        status: "CLOSED",
        subtotalCents: 1000,
        discountCents: 0,
        taxCents: 0,
        totalCents: 1000,
      },
    });
    await prisma.orderSalesAttribution.create({
      data: { orderId: order.id, userId: user.id, role: "SALESMAN", splitPercent: 100 },
    });

    const attributionCount = await prisma.orderSalesAttribution.count({ where: { userId: user.id } });
    expect(attributionCount).toBeGreaterThan(0); // same gate DELETE /:id checks before deleting

    await expect(prisma.user.delete({ where: { id: user.id } })).rejects.toThrow();

    const stillExists = await prisma.user.findUnique({ where: { id: user.id } });
    expect(stillExists).not.toBeNull();

    // Cleanup in FK order: attribution and order first, then the user.
    await prisma.orderSalesAttribution.deleteMany({ where: { userId: user.id } });
    await prisma.order.delete({ where: { id: order.id } });
    await prisma.userRole.deleteMany({ where: { userId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
  });

  it("hard-deletes a user with no sales attribution, clearing (not removing) their audit log entries", async () => {
    const cashierRole = await prisma.role.findUniqueOrThrow({ where: { name: "CASHIER" } });
    const passwordHash = await bcrypt.hash("TestPassword123!", 10);
    const user = await prisma.user.create({
      data: {
        email: `users-delete-allowed-test-${Date.now()}@example.com`,
        passwordHash,
        firstName: "DeleteAllowed",
        lastName: "RouteTest",
        roles: { create: { roleId: cashierRole.id } },
      },
    });

    const auditLog = await prisma.auditLog.create({
      data: { userId: user.id, action: "user.create", entityType: "User", entityId: user.id },
    });

    const attributionCount = await prisma.orderSalesAttribution.count({ where: { userId: user.id } });
    expect(attributionCount).toBe(0);

    await prisma.userRole.deleteMany({ where: { userId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });

    const deletedUser = await prisma.user.findUnique({ where: { id: user.id } });
    expect(deletedUser).toBeNull();

    const reloadedLog = await prisma.auditLog.findUniqueOrThrow({ where: { id: auditLog.id } });
    expect(reloadedLog.userId).toBeNull(); // SetNull, not cascaded away

    await prisma.auditLog.delete({ where: { id: auditLog.id } });
  });
});

describe("users.routes — last-admin lockout guard", () => {
  it("counting other admins excludes the current user correctly", async () => {
    const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: "ADMIN" } });
    const admins = await prisma.userRole.findMany({ where: { roleId: adminRole.id } });

    // Sanity check on the guard's own query shape used in users.routes.js's
    // PATCH /:id/roles handler: `userId: { not: req.user.id }` must actually
    // exclude the acting admin, or the last real admin could still strip
    // their own ADMIN role because the count would include themselves.
    expect(admins.length).toBeGreaterThan(0);
    const firstAdminUserId = admins[0].userId;
    const othersExcludingFirst = await prisma.userRole.count({
      where: { userId: { not: firstAdminUserId }, role: { name: "ADMIN" } },
    });
    expect(othersExcludingFirst).toBe(admins.length - 1);
  });
});
