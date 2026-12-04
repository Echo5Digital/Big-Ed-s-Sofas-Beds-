"use client";

import { useCallback, useEffect, useState } from "react";
import { Star, Archive, Trash2, Undo2, ChevronDown, ChevronLeft, ChevronRight, Paperclip } from "lucide-react";
import RequireAuth from "@/components/layout/RequireAuth";
import PageHeader from "@/components/ui/PageHeader";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { api, ApiClientError } from "@/lib/api/client";
import { useAuth } from "@/lib/hooks/useAuth";

const PAGE_SIZE = 20;

// Dropdown options. "NONE" is the untriaged "Select" state.
const STATUS_OPTIONS = [
  { value: "NONE", label: "Select" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "REJECTED", label: "Rejected" },
];

const STATUS_SELECT_TONES = {
  NONE: "border-black/15 bg-white text-brand-charcoal",
  RESOLVED: "border-green-300 bg-green-50 text-green-800",
  REJECTED: "border-red-300 bg-red-50 text-red-700",
};

// /contact form submissions. Same "staff can act, never edit" rule as
// ProductReviewsTab.jsx: a message's name/email/body are exactly what the
// customer sent. Important-first, then newest first (see
// messages.service.js listMessages) — that's what staff need to triage.
//
// Compact list (name / email / status dropdown); clicking a row expands the
// full details and actions. Choosing Resolved/Rejected asks for a note first
// (optional for Resolved, required for Rejected).
function MessagesContent() {
  const { hasPermission } = useAuth();
  const [messages, setMessages] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pagination, setPagination] = useState({ page: 1, pageSize: PAGE_SIZE, total: 0 });
  const [page, setPage] = useState(1);
  const [error, setError] = useState(null);
  const [actioningId, setActioningId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  // { message, resolution } while the note modal is open.
  const [pending, setPending] = useState(null);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState(null);
  const [saving, setSaving] = useState(false);
  const canWrite = hasPermission("messages:write");

  const load = useCallback(() => {
    api
      .get(`/messages?page=${page}&pageSize=${PAGE_SIZE}`)
      .then((data) => {
        // Archiving/deleting the last row of the last page leaves it empty —
        // step back one page (the effect re-runs load for it).
        const lastPage = Math.max(1, Math.ceil(data.pagination.total / data.pagination.pageSize));
        if (data.pagination.page > lastPage) {
          setPage(lastPage);
          return;
        }
        setMessages(data.messages);
        setUnreadCount(data.unreadCount);
        setPagination(data.pagination);
      })
      .catch((err) => setError(err instanceof ApiClientError ? err.message : "Failed to load messages."));
  }, [page]);

  useEffect(() => {
    load();
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(pagination.total / pagination.pageSize));

  function replaceMessage(updated) {
    setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
  }

  // Expanding a NEW message marks it read — mirrors a normal email inbox,
  // rather than needing a separate "mark as read" click for every message.
  async function handleToggleOpen(message) {
    const opening = expandedId !== message.id;
    setExpandedId(opening ? message.id : null);
    if (!opening || message.status !== "NEW") return;
    setError(null);
    try {
      const data = await api.patch(`/messages/${message.id}/read`, {});
      replaceMessage(data.message);
      setUnreadCount((n) => Math.max(0, n - 1));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to mark message read.");
    }
  }

  async function saveResolution(message, resolution, noteText) {
    const data = await api.patch(`/messages/${message.id}/resolution`, { resolution, note: noteText });
    replaceMessage(data.message);
    if (message.status === "NEW" && data.message.status !== "NEW") setUnreadCount((n) => Math.max(0, n - 1));
  }

  async function handleStatusChange(message, resolution) {
    if (resolution === (message.resolution ?? "NONE")) return;
    if (resolution === "NONE") {
      // Back to "Select" — no note needed, just clears the previous outcome.
      setActioningId(message.id);
      setError(null);
      try {
        await saveResolution(message, "NONE");
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : "Failed to update status.");
      } finally {
        setActioningId(null);
      }
      return;
    }
    setPending({ message, resolution });
    setNote(message.resolution === resolution ? (message.resolutionNote ?? "") : "");
    setNoteError(null);
  }

  function closeModal() {
    if (saving) return;
    setPending(null);
  }

  async function handleConfirm(e) {
    e.preventDefault();
    const trimmed = note.trim();
    if (pending.resolution === "REJECTED" && !trimmed) {
      setNoteError("Reason for rejection is required.");
      return;
    }
    setSaving(true);
    setNoteError(null);
    try {
      await saveResolution(pending.message, pending.resolution, trimmed);
      setPending(null);
    } catch (err) {
      setNoteError(err instanceof ApiClientError ? err.message : "Failed to update status.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleImportant(message) {
    setActioningId(message.id);
    setError(null);
    try {
      const data = await api.patch(`/messages/${message.id}/important`, { isImportant: !message.isImportant });
      replaceMessage(data.message);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to update message.");
    } finally {
      setActioningId(null);
    }
  }

  async function handleArchive(message) {
    setActioningId(message.id);
    setError(null);
    try {
      await api.patch(`/messages/${message.id}/archive`, {});
      load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to archive message.");
    } finally {
      setActioningId(null);
    }
  }

  async function handleDelete(message) {
    setActioningId(message.id);
    setError(null);
    try {
      await api.delete(`/messages/${message.id}`);
      load();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to delete message.");
    } finally {
      setActioningId(null);
    }
  }

  const from = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const to = Math.min(pagination.page * pagination.pageSize, pagination.total);

  return (
    <div>
      <PageHeader
        title="Messages"
        subtitle={messages ? `${unreadCount} unread · ${pagination.total} total` : "Contact form submissions"}
      />

      {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {messages === null ? (
        <p className="text-sm text-brand-charcoal/50">Loading messages…</p>
      ) : messages.length === 0 ? (
        <p className="text-sm text-brand-charcoal/60">No messages yet.</p>
      ) : (
        <>
          <div className="overflow-hidden rounded-xl border border-black/10 bg-white">
            {/* Column headings — desktop only; on phones each row stacks name over email. */}
            <div className="hidden grid-cols-[1fr_1.4fr_9rem] gap-3 border-b border-black/10 bg-gray-50 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-brand-charcoal/60 sm:grid">
              <span>Name</span>
              <span>Email</span>
              <span>Status</span>
            </div>

            <ul className="divide-y divide-black/5">
              {messages.map((message) => {
                const isReturn = message.isReturnRequest;
                const isOpen = expandedId === message.id;
                const isUnread = message.status === "NEW";
                const resolution = message.resolution ?? "NONE";
                return (
                  <li key={message.id} className={isReturn ? "bg-red-50/60" : isUnread ? "bg-brand-gold/5" : ""}>
                    <div
                      role="button"
                      tabIndex={0}
                      aria-expanded={isOpen}
                      onClick={() => handleToggleOpen(message)}
                      onKeyDown={(e) => {
                        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          handleToggleOpen(message);
                        }
                      }}
                      className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 px-4 py-3 hover:bg-black/[0.02] sm:grid-cols-[1fr_1.4fr_9rem] sm:gap-y-0"
                    >
                      <div className="col-start-1 flex min-w-0 items-center gap-2">
                        <ChevronDown
                          className={`size-4 shrink-0 text-brand-charcoal/40 transition-transform ${isOpen ? "rotate-180" : ""}`}
                          aria-hidden="true"
                        />
                        {isUnread && <span className="size-2 shrink-0 rounded-full bg-brand-red" title="Unread" />}
                        <span className={`truncate text-sm text-brand-charcoal ${isUnread ? "font-bold" : "font-semibold"}`}>
                          {message.name}
                        </span>
                        {message.isImportant && (
                          <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-500" aria-label="Important" />
                        )}
                        {isReturn && (
                          <Undo2 className="size-3.5 shrink-0 text-red-600" aria-label="Return request" />
                        )}
                      </div>

                      <p className="col-start-1 row-start-2 truncate pl-6 text-xs text-brand-charcoal/60 sm:col-start-2 sm:row-start-1 sm:pl-0 sm:text-sm">
                        {message.email}
                      </p>

                      <div
                        className="col-start-2 row-span-2 row-start-1 sm:col-start-3 sm:row-span-1"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        {canWrite ? (
                          <select
                            aria-label={`Status for ${message.name}`}
                            value={resolution}
                            disabled={actioningId === message.id}
                            onChange={(e) => handleStatusChange(message, e.target.value)}
                            className={`w-full rounded-lg border px-2.5 py-1.5 text-sm font-medium focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red disabled:opacity-50 ${STATUS_SELECT_TONES[resolution]}`}
                          >
                            {STATUS_OPTIONS.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <Badge tone={resolution === "RESOLVED" ? "success" : resolution === "REJECTED" ? "danger" : "default"}>
                            {STATUS_OPTIONS.find((o) => o.value === resolution).label}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {isOpen && (
                      <div className="flex flex-col gap-3 border-t border-black/5 bg-white px-4 py-4 sm:pl-10">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-brand-charcoal/60">
                          <span>{new Date(message.createdAt).toLocaleString()}</span>
                          <Badge tone={isUnread ? "warning" : "default"}>{isUnread ? "Unread" : "Read"}</Badge>
                          {message.isImportant && <Badge tone="danger">Important</Badge>}
                          {isReturn && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700">
                              <Undo2 className="size-3.5" aria-hidden="true" />
                              Return
                            </span>
                          )}
                        </div>

                        <p className="break-words text-sm whitespace-pre-wrap text-brand-charcoal">{message.message}</p>

                        {isReturn && (
                          <dl className="flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
                            <div className="flex flex-wrap gap-x-2">
                              <dt className="font-semibold text-brand-charcoal">Order reference:</dt>
                              <dd className="break-all text-brand-charcoal/80">
                                {message.returnOrderReference || "Not provided"}
                              </dd>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2">
                              <dt className="font-semibold text-brand-charcoal">Attachment:</dt>
                              <dd>
                                {message.returnAttachmentUrl ? (
                                  <a
                                    href={message.returnAttachmentUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-brand-red hover:text-brand-red-dark"
                                  >
                                    <Paperclip className="size-3.5" aria-hidden="true" />
                                    View file
                                  </a>
                                ) : (
                                  <span className="text-brand-charcoal/60">None</span>
                                )}
                              </dd>
                            </div>
                          </dl>
                        )}

                        {message.resolution && (
                          <div
                            className={`rounded-lg border p-3 text-sm ${
                              message.resolution === "RESOLVED"
                                ? "border-green-200 bg-green-50 text-green-900"
                                : "border-red-200 bg-red-50 text-red-900"
                            }`}
                          >
                            <p className="font-semibold">
                              {message.resolution === "RESOLVED" ? "Resolved" : "Rejected"}
                              {message.resolvedAt && (
                                <span className="ml-2 text-xs font-normal opacity-70">
                                  {new Date(message.resolvedAt).toLocaleString()}
                                </span>
                              )}
                            </p>
                            <p className="mt-1 break-words whitespace-pre-wrap">
                              {message.resolutionNote ||
                                (message.resolution === "RESOLVED" ? "No note added." : "No reason recorded.")}
                            </p>
                          </div>
                        )}

                        {canWrite && (
                          <div className="flex flex-wrap gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              icon={Star}
                              onClick={() => handleToggleImportant(message)}
                              disabled={actioningId === message.id}
                            >
                              {message.isImportant ? "Unmark Important" : "Mark Important"}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              icon={Archive}
                              onClick={() => handleArchive(message)}
                              disabled={actioningId === message.id}
                            >
                              Archive
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              icon={Trash2}
                              onClick={() => handleDelete(message)}
                              disabled={actioningId === message.id}
                            >
                              Delete
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
            <p className="text-sm text-brand-charcoal/60">
              Showing {from}–{to} of {pagination.total}
            </p>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                icon={ChevronLeft}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={pagination.page <= 1}
              >
                Prev
              </Button>
              <span className="px-2 text-sm text-brand-charcoal/70">
                Page {pagination.page} of {totalPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={pagination.page >= totalPages}
              >
                Next
                <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </>
      )}

      <Modal
        open={Boolean(pending)}
        onClose={closeModal}
        title={pending?.resolution === "REJECTED" ? "Reject message" : "Resolve message"}
      >
        {pending && (
          <form onSubmit={handleConfirm} className="flex flex-col gap-3">
            <p className="text-sm text-brand-charcoal/70">
              {pending.message.name} · {pending.message.email}
            </p>
            <textarea
              autoFocus
              rows={4}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              aria-label={pending.resolution === "REJECTED" ? "Reason for rejection" : "Note (optional)"}
              placeholder={pending.resolution === "REJECTED" ? "Reason for rejection" : "Add a note (optional)"}
              className="rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
            />
            {noteError && <p className="text-sm text-red-700">{noteError}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={closeModal} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : pending.resolution === "REJECTED" ? "Reject" : "Mark Resolved"}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <RequireAuth permission="messages:read">
      <MessagesContent />
    </RequireAuth>
  );
}
