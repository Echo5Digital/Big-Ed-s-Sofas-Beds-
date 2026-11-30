const express = require("express");
const bcrypt = require("bcryptjs");
const rateLimit = require("express-rate-limit");
const { prisma } = require("@big-eds/database");
const { loginSchema, userChangeOwnPasswordSchema } = require("@big-eds/validation");
const { asyncHandler } = require("../middleware/asyncHandler");
const { validateBody } = require("../middleware/validate");
// /me is shared session-check infra for both apps/admin and apps/pos (both
// poll it to hydrate their own useAuth hook) — it must stay reachable for a
// Cashier so POS's own login works, so this route uses the Cashier-allowing
// variant. Every route that actually serves admin-only data uses the
// default-exported requireAuth (blocks Cashier-only) instead.
const { requireAuthAllowCashier } = require("../middleware/auth");
const { UnauthorizedError, ApiError, ConflictError } = require("../lib/errors");
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  cookieOptions,
} = require("../lib/tokens");
const { env } = require("../lib/env");

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { message: "Too many login attempts. Try again later." } },
});

// Changing a password asks for the current one, so this is also a guessing
// surface for someone holding a stolen session — keep it tight. Keyed by the
// signed-in user rather than IP, same reasoning as customerAccount.routes.js's
// changePasswordLimiter.
const changeOwnPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) => `user:${req.user.id}`,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { message: "Too many password change attempts. Try again later." } },
});

// Must mirror requireAuth's shape exactly (roles + permissions) — the login
// and refresh responses are what the admin/POS clients seed their auth
// context from, and a thinner shape here means hasPermission() silently
// evaluates false for every permission until a later /auth/me refetch.
function toPublicUser(user) {
  const permissions = new Set(
    user.roles.flatMap((ur) => ur.role.permissions.map((rp) => rp.permission.key))
  );

  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    employeeId: user.employeeId,
    roles: user.roles.map((ur) => ur.role.name),
    permissions: Array.from(permissions),
  };
}

async function loadUserWithRoles(userId) {
  return prisma.user.findUnique({
    where: { id: userId },
    include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
  });
}

router.post(
  "/login",
  loginLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
      include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const accessToken = signAccessToken({ sub: user.id });
    const refreshToken = signRefreshToken({ sub: user.id });

    res.cookie(ACCESS_COOKIE, accessToken, cookieOptions(env.accessTokenTtlMinutes * 60 * 1000));
    res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions(env.refreshTokenTtlDays * 24 * 60 * 60 * 1000));

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "auth.login",
        entityType: "User",
        entityId: user.id,
      },
    });

    res.json({ user: toPublicUser(user) });
  })
);

// Self-service password change for the signed-in staff member themselves —
// any authenticated user including Cashier (requireAuthAllowCashier), since
// this isn't admin-only data, just this one account's own credential.
// Mirrors customerAccount.service.js's changePassword: a wrong current
// password answers 400, never 401, so the admin SPA doesn't mistake it for
// an expired session and sign the user out.
router.post(
  "/change-password",
  requireAuthAllowCashier,
  changeOwnPasswordLimiter,
  validateBody(userChangeOwnPasswordSchema),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) throw new UnauthorizedError("Account not found or disabled");

    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      throw new ApiError(400, "Your current password isn't right.", { reason: "incorrect_password" });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    // Guarded on the hash we just verified against: if the password was
    // changed from another tab/device in the meantime, this update does
    // nothing instead of silently overwriting that change.
    const updated = await prisma.user.updateMany({
      where: { id: user.id, passwordHash: user.passwordHash },
      data: { passwordHash },
    });
    if (updated.count === 0) {
      throw new ConflictError("Your password was just changed elsewhere. Please try again.", {
        reason: "stale_password",
      });
    }

    await prisma.auditLog.create({
      data: {
        userId: user.id,
        action: "auth.password.change",
        entityType: "User",
        entityId: user.id,
      },
    });

    res.json({ success: true });
  })
);

router.post(
  "/refresh",
  asyncHandler(async (req, res) => {
    const token = req.cookies?.[REFRESH_COOKIE];
    if (!token) {
      throw new UnauthorizedError("No refresh token");
    }

    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch {
      throw new UnauthorizedError("Invalid or expired refresh token");
    }

    const user = await loadUserWithRoles(payload.sub);
    if (!user || !user.isActive) {
      throw new UnauthorizedError("Account not found or disabled");
    }

    const accessToken = signAccessToken({ sub: user.id });
    res.cookie(ACCESS_COOKIE, accessToken, cookieOptions(env.accessTokenTtlMinutes * 60 * 1000));

    res.json({ user: toPublicUser(user) });
  })
);

router.post(
  "/logout",
  asyncHandler(async (req, res) => {
    // clearCookie must be called with matching attributes (secure, sameSite,
    // partitioned) to the original Set-Cookie, or some browsers won't
    // actually clear it.
    const clearOptions = {
      path: "/",
      secure: env.cookieSecure,
      sameSite: env.cookieSameSite,
      partitioned: env.cookieSameSite === "none",
    };
    res.clearCookie(ACCESS_COOKIE, clearOptions);
    res.clearCookie(REFRESH_COOKIE, clearOptions);
    res.json({ success: true });
  })
);

router.get(
  "/me",
  requireAuthAllowCashier,
  asyncHandler(async (req, res) => {
    res.json({
      user: {
        id: req.user.id,
        email: req.user.email,
        firstName: req.user.firstName,
        lastName: req.user.lastName,
        employeeId: req.user.employeeId,
        roles: req.user.roles,
        permissions: Array.from(req.user.permissions),
      },
    });
  })
);

module.exports = router;
