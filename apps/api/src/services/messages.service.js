const { prisma } = require("@big-eds/database");
const { NotFoundError } = require("../lib/errors");

// The storefront /contact form's inbox — a guest-submitted inquiry, not tied
// to a signed-in Customer account (same free-text-author convention as
// Review; see schema.prisma's ContactMessage comment).

function serializeMessage(message) {
  return {
    id: message.id,
    name: message.name,
    email: message.email,
    message: message.message,
    status: message.status,
    isImportant: message.isImportant,
    isReturnRequest: message.isReturnRequest,
    returnOrderReference: message.returnOrderReference,
    returnAttachmentUrl: message.returnAttachmentUrl,
    resolution: message.resolution,
    resolutionNote: message.resolutionNote,
    resolvedAt: message.resolvedAt,
    createdAt: message.createdAt,
  };
}

async function createMessage({ name, email, message }) {
  const created = await prisma.contactMessage.create({ data: { name, email, message } });
  return serializeMessage(created);
}

// Storefront My Orders "Request Return" flow (POST /messages/return) — a
// return request is a ContactMessage with isReturnRequest: true plus the
// order reference the customer typed and/or the Cloudinary URL of a file
// they attached; see the ContactMessage model comment in schema.prisma for
// why this isn't a new table.
async function createReturnMessage({
  name,
  email,
  message,
  returnOrderReference,
  returnAttachmentUrl,
  returnAttachmentPublicId,
}) {
  const created = await prisma.contactMessage.create({
    data: {
      name,
      email,
      message,
      isReturnRequest: true,
      returnOrderReference,
      returnAttachmentUrl,
      returnAttachmentPublicId,
    },
  });
  return serializeMessage(created);
}

// Default admin list excludes ARCHIVED — staff explicitly archives a message
// to dismiss it from the working inbox view without deleting the record.
// Hard-capped (same convention as orders.routes.js/reports.routes.js) —
// previously had no take at all, so every non-archived message ever
// submitted (contact form + Return requests) loaded on every inbox view.
// No pagination UI exists for Messages yet, so a cap for now; staff archive
// messages to keep the working inbox well under this anyway.
// Paginated via page/pageSize (the admin Messages page uses 20 per page);
// called with no arguments it behaves as before — first 500, newest first.
async function listMessages({ page = 1, pageSize = 500 } = {}) {
  const messages = await prisma.contactMessage.findMany({
    where: { status: { not: "ARCHIVED" } },
    // Important first, then newest — the two things staff triage by.
    orderBy: [{ isImportant: "desc" }, { createdAt: "desc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
  });
  return messages.map(serializeMessage);
}

// Totals across the whole (non-archived) inbox, not just the current page —
// drives the page header and the pager.
async function countVisibleMessages() {
  const [total, unread] = await Promise.all([
    prisma.contactMessage.count({ where: { status: { not: "ARCHIVED" } } }),
    prisma.contactMessage.count({ where: { status: "NEW" } }),
  ]);
  return { total, unread };
}

async function countUnreadAndImportant() {
  const [unread, important, total, returnRequests] = await Promise.all([
    prisma.contactMessage.count({ where: { status: "NEW" } }),
    prisma.contactMessage.count({ where: { isImportant: true, status: { not: "ARCHIVED" } } }),
    prisma.contactMessage.count(),
    // Unactioned return requests — the notification bell's "needs a
    // decision" entry, same isReturnRequest index used by the storefront's
    // "Request Return" flow comment in schema.prisma.
    prisma.contactMessage.count({ where: { isReturnRequest: true, status: { not: "ARCHIVED" } } }),
  ]);
  return { unread, important, total, returnRequests };
}

// Lightweight list for the notification bell's return-request dropdown
// entries — same shape/ordering convention as listMessages() above, filtered
// and capped since the bell only needs enough to show a short preview list,
// not the full triage inbox.
async function listReturnRequests() {
  const messages = await prisma.contactMessage.findMany({
    where: { isReturnRequest: true, status: { not: "ARCHIVED" } },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return messages.map(serializeMessage);
}

async function findOwnedMessage(id) {
  const message = await prisma.contactMessage.findUnique({ where: { id } });
  if (!message) throw new NotFoundError("Message not found");
  return message;
}

async function markRead(id) {
  await findOwnedMessage(id);
  const updated = await prisma.contactMessage.update({ where: { id }, data: { status: "READ" } });
  return serializeMessage(updated);
}

// Staff triage status. "NONE" is the dropdown's "Select" option and clears the
// resolution + note together. Setting Resolved/Rejected also marks a NEW
// message read — staff have clearly dealt with it. The note was already
// validated (required for REJECTED) by messageResolutionSchema.
async function setResolution(id, { resolution, note }) {
  const existing = await findOwnedMessage(id);
  const data =
    resolution === "NONE"
      ? { resolution: null, resolutionNote: null, resolvedAt: null }
      : {
          resolution,
          resolutionNote: note || null,
          resolvedAt: new Date(),
          ...(existing.status === "NEW" ? { status: "READ" } : {}),
        };
  const updated = await prisma.contactMessage.update({ where: { id }, data });
  return serializeMessage(updated);
}

async function setImportant(id, isImportant) {
  await findOwnedMessage(id);
  const updated = await prisma.contactMessage.update({ where: { id }, data: { isImportant } });
  return serializeMessage(updated);
}

async function archiveMessage(id) {
  await findOwnedMessage(id);
  const updated = await prisma.contactMessage.update({ where: { id }, data: { status: "ARCHIVED" } });
  return serializeMessage(updated);
}

async function deleteMessage(id) {
  await findOwnedMessage(id);
  await prisma.contactMessage.delete({ where: { id } });
}

module.exports = {
  createMessage,
  createReturnMessage,
  listMessages,
  countVisibleMessages,
  setResolution,
  listReturnRequests,
  countUnreadAndImportant,
  markRead,
  setImportant,
  archiveMessage,
  deleteMessage,
};
