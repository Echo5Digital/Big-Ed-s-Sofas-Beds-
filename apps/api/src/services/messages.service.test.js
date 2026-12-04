const { prisma } = require("@big-eds/database");
const service = require("./messages.service");

// Runs against the real dev database (same convention as the other service
// tests — no Prisma mock layer). Every row is tagged with a per-run prefix
// and removed by exact id/prefix in afterAll.
const RUN = Date.now();
const emailPrefix = `messages-test-${RUN}`;
let counter = 0;

async function newMessage(overrides = {}) {
  counter += 1;
  return prisma.contactMessage.create({
    data: {
      name: "Test Customer",
      email: `${emailPrefix}-${counter}@example.com`,
      message: "Hello, I have a question.",
      ...overrides,
    },
  });
}

afterAll(async () => {
  await prisma.contactMessage.deleteMany({ where: { email: { startsWith: emailPrefix } } });
});

describe("messages.service — createMessage", () => {
  it("creates a message with NEW status and isImportant false by default", async () => {
    const result = await service.createMessage({
      name: "Jane Doe",
      email: `${emailPrefix}-create@example.com`,
      message: "Do you deliver to Austin?",
    });

    expect(result).toMatchObject({
      name: "Jane Doe",
      email: `${emailPrefix}-create@example.com`,
      message: "Do you deliver to Austin?",
      status: "NEW",
      isImportant: false,
    });
    expect(result.id).toBeTruthy();
  });
});

describe("messages.service — createReturnMessage", () => {
  it("creates a message with isReturnRequest true and the return fields set", async () => {
    const result = await service.createReturnMessage({
      name: "Jane Doe",
      email: `${emailPrefix}-return@example.com`,
      message: "This sofa arrived damaged.",
      returnOrderReference: "BE-10042",
      returnAttachmentUrl: null,
      returnAttachmentPublicId: null,
    });

    expect(result).toMatchObject({
      name: "Jane Doe",
      status: "NEW",
      isImportant: false,
      isReturnRequest: true,
      returnOrderReference: "BE-10042",
      returnAttachmentUrl: null,
    });
  });

  it("stores an attachment URL when no typed reference is given", async () => {
    const result = await service.createReturnMessage({
      name: "John Smith",
      email: `${emailPrefix}-return-file@example.com`,
      message: "Please process a return, receipt attached.",
      returnOrderReference: null,
      returnAttachmentUrl: "https://res.cloudinary.com/demo/raw/upload/returns/receipt.pdf",
      returnAttachmentPublicId: "returns/receipt",
    });

    expect(result.returnOrderReference).toBeNull();
    expect(result.returnAttachmentUrl).toBe("https://res.cloudinary.com/demo/raw/upload/returns/receipt.pdf");
  });

  it("does not mark a plain createMessage contact as a return request", async () => {
    const result = await service.createMessage({
      name: "Jane Doe",
      email: `${emailPrefix}-plain@example.com`,
      message: "Just a question.",
    });
    expect(result.isReturnRequest).toBe(false);
    expect(result.returnOrderReference).toBeNull();
  });
});

describe("messages.service — listMessages", () => {
  it("excludes ARCHIVED messages", async () => {
    const visible = await newMessage();
    const archived = await newMessage({ status: "ARCHIVED" });

    const messages = await service.listMessages();
    const ids = messages.map((m) => m.id);

    expect(ids).toContain(visible.id);
    expect(ids).not.toContain(archived.id);
  });

  it("orders important messages first, then newest first", async () => {
    const older = await newMessage({ createdAt: new Date(Date.now() - 60_000) });
    const newer = await newMessage();
    const important = await newMessage({ isImportant: true, createdAt: new Date(Date.now() - 120_000) });

    const messages = await service.listMessages();
    const ids = messages.map((m) => m.id);
    const importantIndex = ids.indexOf(important.id);
    const newerIndex = ids.indexOf(newer.id);
    const olderIndex = ids.indexOf(older.id);

    expect(importantIndex).toBeLessThan(newerIndex);
    expect(newerIndex).toBeLessThan(olderIndex);
  });
});

describe("messages.service — countUnreadAndImportant", () => {
  it("counts NEW as unread, excludes ARCHIVED from important, and counts everything in total", async () => {
    const before = await service.countUnreadAndImportant();

    await newMessage(); // NEW, not important
    await newMessage({ isImportant: true }); // NEW, important
    await newMessage({ status: "READ", isImportant: true }); // READ, important
    await newMessage({ status: "ARCHIVED", isImportant: true }); // ARCHIVED, important — excluded from important count

    const after = await service.countUnreadAndImportant();

    expect(after.unread - before.unread).toBe(2);
    expect(after.important - before.important).toBe(2);
    expect(after.total - before.total).toBe(4);
  });
});

describe("messages.service — markRead / setImportant / archiveMessage", () => {
  it("marks a message read", async () => {
    const message = await newMessage();
    const updated = await service.markRead(message.id);
    expect(updated.status).toBe("READ");
  });

  it("toggles isImportant independently of status", async () => {
    const message = await newMessage({ status: "READ" });
    const flagged = await service.setImportant(message.id, true);
    expect(flagged).toMatchObject({ status: "READ", isImportant: true });

    const unflagged = await service.setImportant(message.id, false);
    expect(unflagged).toMatchObject({ status: "READ", isImportant: false });
  });

  it("archives a message", async () => {
    const message = await newMessage();
    const archived = await service.archiveMessage(message.id);
    expect(archived.status).toBe("ARCHIVED");
  });

  it("throws NotFoundError for a message id that doesn't exist", async () => {
    await expect(service.markRead("00000000-0000-0000-0000-000000000000")).rejects.toThrow("Message not found");
  });
});

describe("messages.service — deleteMessage", () => {
  it("deletes a message", async () => {
    const message = await newMessage();
    await service.deleteMessage(message.id);
    const found = await prisma.contactMessage.findUnique({ where: { id: message.id } });
    expect(found).toBeNull();
  });
});

describe("messages.service — setResolution", () => {
  it("resolves with an optional note, stamps resolvedAt, and marks a NEW message read", async () => {
    const message = await newMessage();
    const result = await service.setResolution(message.id, { resolution: "RESOLVED", note: "Called customer." });
    expect(result).toMatchObject({ resolution: "RESOLVED", resolutionNote: "Called customer.", status: "READ" });
    expect(result.resolvedAt).toBeTruthy();
  });

  it("allows RESOLVED with no note", async () => {
    const message = await newMessage();
    const result = await service.setResolution(message.id, { resolution: "RESOLVED" });
    expect(result).toMatchObject({ resolution: "RESOLVED", resolutionNote: null });
  });

  it("rejects with a reason", async () => {
    const message = await newMessage();
    const result = await service.setResolution(message.id, { resolution: "REJECTED", note: "Out of policy." });
    expect(result).toMatchObject({ resolution: "REJECTED", resolutionNote: "Out of policy." });
  });

  it("NONE clears the resolution, note and timestamp", async () => {
    const message = await newMessage();
    await service.setResolution(message.id, { resolution: "REJECTED", note: "No." });
    const cleared = await service.setResolution(message.id, { resolution: "NONE" });
    expect(cleared).toMatchObject({ resolution: null, resolutionNote: null, resolvedAt: null });
  });

  it("throws NotFoundError for an unknown id", async () => {
    await expect(
      service.setResolution("00000000-0000-0000-0000-000000000000", { resolution: "RESOLVED" })
    ).rejects.toThrow("Message not found");
  });
});

describe("messages.service — listMessages pagination", () => {
  it("honours pageSize and page without overlap", async () => {
    await newMessage();
    await newMessage();
    const first = await service.listMessages({ page: 1, pageSize: 1 });
    const second = await service.listMessages({ page: 2, pageSize: 1 });
    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
    expect(first[0].id).not.toBe(second[0].id);
  });
});

describe("messageResolutionSchema", () => {
  const { messageResolutionSchema } = require("@big-eds/validation");

  it("requires a note for REJECTED", () => {
    expect(messageResolutionSchema.safeParse({ resolution: "REJECTED" }).success).toBe(false);
    expect(messageResolutionSchema.safeParse({ resolution: "REJECTED", note: "   " }).success).toBe(false);
    expect(messageResolutionSchema.safeParse({ resolution: "REJECTED", note: "Reason" }).success).toBe(true);
  });

  it("makes the note optional for RESOLVED and NONE", () => {
    expect(messageResolutionSchema.safeParse({ resolution: "RESOLVED" }).success).toBe(true);
    expect(messageResolutionSchema.safeParse({ resolution: "NONE" }).success).toBe(true);
  });

  it("rejects unknown statuses", () => {
    expect(messageResolutionSchema.safeParse({ resolution: "DONE" }).success).toBe(false);
  });
});
