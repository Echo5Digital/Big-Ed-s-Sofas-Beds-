const express = require("express");
const multer = require("multer");
const { setTimeout: delay } = require("timers/promises");
const { prisma } = require("@big-eds/database");
const { advertisementSendSchema } = require("@big-eds/validation");
const { asyncHandler } = require("../middleware/asyncHandler");
const { validateBody } = require("../middleware/validate");
const { requireAuth, requirePermission } = require("../middleware/auth");
const { NotFoundError, ValidationError } = require("../lib/errors");
const cloudinary = require("../lib/cloudinary");
const { escapeLikeWildcards } = require("../lib/searchText");
const { sendAdvertisement } = require("../lib/mailer");

const router = express.Router();

router.use(requireAuth);
router.use(requirePermission("advertisements:send"));

// Same in-memory-buffer-then-stream-to-Cloudinary pattern as catalog.routes.js's
// /admin/images — nothing is written to local disk.
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      return cb(new ValidationError({ file: "Only JPEG, PNG, WebP, or GIF images are allowed" }));
    }
    cb(null, true);
  },
});

function uploadBufferToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "advertisements", resource_type: "image" },
      (err, result) => (err ? reject(err) : resolve(result))
    );
    stream.end(buffer);
  });
}

// A Customer row is unique per [email, channel] (see schema.prisma), not
// globally — the same person can have both an ONLINE and a POS row sharing
// one email. Collapsing here is what keeps a single advertisement send from
// emailing that person twice. Keeps whichever row has a usable name over one
// that doesn't, so the greeting isn't blank just because the first row found
// happened to be an unnamed guest checkout.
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

router.get(
  "/recipients",
  asyncHandler(async (req, res) => {
    const { q } = req.query;
    const where = { email: { not: null } };
    if (typeof q === "string" && q.trim()) {
      const contains = { contains: escapeLikeWildcards(q.trim()), mode: "insensitive" };
      where.OR = [{ email: contains }, { firstName: contains }, { lastName: contains }];
    }

    const customers = await prisma.customer.findMany({
      where,
      select: { email: true, firstName: true, lastName: true },
    });

    res.json({ recipients: dedupeByEmail(customers) });
  })
);

router.post(
  "/upload-image",
  upload.single("image"),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new ValidationError({ image: "An image file is required" });
    }
    const result = await uploadBufferToCloudinary(req.file.buffer);
    res.json({ url: result.secure_url, publicId: result.public_id });
  })
);

// Sends one email at a time in the background, well after this request has
// already responded — large recipient lists must never hold an HTTP request
// open for minutes, and a short delay between sends keeps this from looking
// like a burst to whatever SMTP provider is configured. Each recipient's row
// is updated as it's attempted so progress is visible via GET /:id while it
// runs, and the parent Advertisement is marked COMPLETED once every
// recipient has been tried (sent or failed — never retried automatically).
async function runAdvertisementSend(advertisementId) {
  const recipients = await prisma.advertisementRecipient.findMany({
    where: { advertisementId, status: "PENDING" },
  });
  const advertisement = await prisma.advertisement.findUnique({ where: { id: advertisementId } });
  if (!advertisement) return;

  let sentCount = 0;
  let failedCount = 0;

  for (const recipient of recipients) {
    try {
      await sendAdvertisement({
        to: recipient.email,
        name: recipient.name,
        subject: advertisement.subject,
        bodyText: advertisement.bodyText,
        imageUrl: advertisement.imageUrl,
      });
      sentCount += 1;
      await prisma.advertisementRecipient.update({
        where: { id: recipient.id },
        data: { status: "SENT", sentAt: new Date() },
      });
    } catch (err) {
      failedCount += 1;
      await prisma.advertisementRecipient.update({
        where: { id: recipient.id },
        data: { status: "FAILED", error: err?.message ?? "Send failed" },
      });
    }
    // Spaced out rather than sent in a tight loop, so a 100+ recipient batch
    // doesn't land on the SMTP provider as a burst.
    await delay(300);
  }

  await prisma.advertisement.update({
    where: { id: advertisementId },
    data: {
      sentCount: { increment: sentCount },
      failedCount: { increment: failedCount },
      status: "COMPLETED",
      completedAt: new Date(),
    },
  });
}

router.post(
  "/send",
  validateBody(advertisementSendSchema),
  asyncHandler(async (req, res) => {
    const { subject, bodyText, imageUrl, imagePublicId, recipientEmails } = req.body;

    // Resolve a display name per recipient email from the same deduped
    // customer set /recipients uses, so the email greeting isn't blank just
    // because the admin only had the email address to select from.
    const customers = await prisma.customer.findMany({
      where: { email: { in: recipientEmails, mode: "insensitive" } },
      select: { email: true, firstName: true, lastName: true },
    });
    const nameByEmail = new Map(dedupeByEmail(customers).map((r) => [r.email.toLowerCase(), r.name]));

    const advertisement = await prisma.$transaction(async (tx) => {
      const created = await tx.advertisement.create({
        data: {
          subject,
          bodyText,
          imageUrl: imageUrl ?? null,
          imagePublicId: imagePublicId ?? null,
          createdById: req.user.id,
          recipientCount: recipientEmails.length,
        },
      });
      await tx.advertisementRecipient.createMany({
        data: recipientEmails.map((email) => ({
          advertisementId: created.id,
          email,
          name: nameByEmail.get(email.toLowerCase()) ?? null,
        })),
      });
      return created;
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "advertisement.send",
        entityType: "Advertisement",
        entityId: advertisement.id,
        metadata: { subject, recipientCount: recipientEmails.length },
      },
    });

    res.status(202).json({ advertisementId: advertisement.id, recipientCount: recipientEmails.length });

    // Fire-and-forget: the HTTP response above has already gone out. Errors
    // here are per-recipient (caught inside the loop) — nothing escapes to
    // crash the process, but log defensively in case something unexpected
    // (e.g. a DB hiccup) still slips through.
    runAdvertisementSend(advertisement.id).catch((err) => {
      console.error(`[advertisements] send loop failed for ${advertisement.id}:`, err);
    });
  })
);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Math.floor(Number(req.query.page)) || 1);
    const pageSize = Math.min(100, Math.max(1, Math.floor(Number(req.query.pageSize)) || 25));

    const [rows, total] = await Promise.all([
      prisma.advertisement.findMany({
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { createdBy: { select: { firstName: true, lastName: true } } },
      }),
      prisma.advertisement.count(),
    ]);

    res.json({
      advertisements: rows.map((ad) => ({
        id: ad.id,
        subject: ad.subject,
        imageUrl: ad.imageUrl,
        recipientCount: ad.recipientCount,
        sentCount: ad.sentCount,
        failedCount: ad.failedCount,
        status: ad.status,
        createdAt: ad.createdAt,
        completedAt: ad.completedAt,
        createdByName: `${ad.createdBy.firstName} ${ad.createdBy.lastName}`,
      })),
      pagination: { page, pageSize, total },
    });
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const advertisement = await prisma.advertisement.findUnique({
      where: { id: req.params.id },
      include: {
        createdBy: { select: { firstName: true, lastName: true } },
        recipients: { orderBy: [{ status: "asc" }, { email: "asc" }] },
      },
    });
    if (!advertisement) throw new NotFoundError("Advertisement not found");

    res.json({
      advertisement: {
        id: advertisement.id,
        subject: advertisement.subject,
        bodyText: advertisement.bodyText,
        imageUrl: advertisement.imageUrl,
        recipientCount: advertisement.recipientCount,
        sentCount: advertisement.sentCount,
        failedCount: advertisement.failedCount,
        status: advertisement.status,
        createdAt: advertisement.createdAt,
        completedAt: advertisement.completedAt,
        createdByName: `${advertisement.createdBy.firstName} ${advertisement.createdBy.lastName}`,
        recipients: advertisement.recipients.map((r) => ({
          email: r.email,
          name: r.name,
          status: r.status,
          error: r.error,
          sentAt: r.sentAt,
        })),
      },
    });
  })
);

module.exports = router;
