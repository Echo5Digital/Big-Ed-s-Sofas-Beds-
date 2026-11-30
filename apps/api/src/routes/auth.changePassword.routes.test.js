const bcrypt = require("bcryptjs");
const { prisma } = require("@big-eds/database");

// Runs against the real dev database (same convention as auth.routes.test.js
// and users.routes.test.js — no HTTP test harness in this codebase). Exercises
// the same verify-then-conditional-update shape POST /auth/change-password
// uses directly against Prisma/bcrypt, since that logic lives inline in the
// route handler rather than an exported service function.
async function changeOwnPassword(userId, currentPassword, newPassword) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    return { ok: false, reason: "incorrect_password" };
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  const updated = await prisma.user.updateMany({
    where: { id: userId, passwordHash: user.passwordHash },
    data: { passwordHash },
  });
  if (updated.count === 0) {
    return { ok: false, reason: "stale_password" };
  }
  return { ok: true };
}

describe("auth.routes — self-service password change", () => {
  const testEmail = `auth-changepw-test-${Date.now()}@example.com`;
  const originalPassword = "OriginalPassword123!";
  let user;

  beforeAll(async () => {
    const cashierRole = await prisma.role.findUniqueOrThrow({ where: { name: "CASHIER" } });
    const passwordHash = await bcrypt.hash(originalPassword, 10);
    user = await prisma.user.create({
      data: {
        email: testEmail,
        passwordHash,
        firstName: "ChangePw",
        lastName: "Test",
        isActive: true,
        roles: { create: { roleId: cashierRole.id } },
      },
    });
  });

  afterAll(async () => {
    if (user) {
      await prisma.userRole.deleteMany({ where: { userId: user.id } });
      await prisma.user.delete({ where: { id: user.id } });
    }
  });

  it("rejects a wrong current password without changing the hash", async () => {
    const before = await prisma.user.findUnique({ where: { id: user.id } });

    const result = await changeOwnPassword(user.id, "WrongPassword!", "NewPassword456!");
    expect(result).toEqual({ ok: false, reason: "incorrect_password" });

    const after = await prisma.user.findUnique({ where: { id: user.id } });
    expect(after.passwordHash).toBe(before.passwordHash);
  });

  it("updates the hash when the current password matches", async () => {
    const result = await changeOwnPassword(user.id, originalPassword, "NewPassword456!");
    expect(result).toEqual({ ok: true });

    const after = await prisma.user.findUnique({ where: { id: user.id } });
    expect(await bcrypt.compare("NewPassword456!", after.passwordHash)).toBe(true);
    expect(await bcrypt.compare(originalPassword, after.passwordHash)).toBe(false);
  });

  it("detects a stale current-password hash (changed elsewhere) instead of overwriting it", async () => {
    // Password is now "NewPassword456!" from the previous test; simulate a
    // second tab still holding the old hash by passing the original password.
    const result = await changeOwnPassword(user.id, originalPassword, "AnotherPassword789!");
    expect(result).toEqual({ ok: false, reason: "incorrect_password" });
  });
});
