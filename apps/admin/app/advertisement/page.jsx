"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Send, Search, Bold, Italic, Underline, List, Smile } from "lucide-react";
import RequireAuth from "@/components/layout/RequireAuth";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import DataTable from "@/components/ui/DataTable";
import Modal from "@/components/ui/Modal";
import AdImagePicker from "@/components/advertisement/AdImagePicker";
import { api, ApiClientError } from "@/lib/api/client";

const MAX_RECIPIENTS = 200;
const SEARCH_DEBOUNCE_MS = 300;
const SEND_STATUS_POLL_MS = 2000;

// Lightweight Markdown-style markup rather than a full rich-text editor —
// bodyText stays a plain string end to end (stored as-is, matches
// advertisementSendSchema), and apps/api/src/lib/mailer.js's
// markupToHtml converts these same markers to real <b>/<i>/<u>/<ul> when
// building the email. Keeping the two in sync is what makes a button here
// actually show up styled in the recipient's inbox.
const EMOJI_OPTIONS = ["😀", "🎉", "🔥", "❤️", "👍", "✨", "🛋️", "🏷️"];

// Wraps the current selection with marker pairs (or inserts a placeholder
// when nothing is selected), then restores focus with the new text selected
// so repeated clicks (e.g. bold then italic on the same words) compose
// naturally instead of fighting the browser's own selection state.
function wrapSelection(textarea, before, after, placeholder) {
  const { selectionStart, selectionEnd, value } = textarea;
  const selected = value.slice(selectionStart, selectionEnd) || placeholder;
  const next = value.slice(0, selectionStart) + before + selected + after + value.slice(selectionEnd);
  const cursorStart = selectionStart + before.length;
  return { next, cursorStart, cursorEnd: cursorStart + selected.length };
}

// Inserts "- " at the start of every selected line (or the current line when
// nothing is selected) — markup.routes.js/mailer.js renders a run of "- "
// lines as a real <ul><li> list.
function bulletSelection(textarea) {
  const { selectionStart, selectionEnd, value } = textarea;
  const lineStart = value.lastIndexOf("\n", selectionStart - 1) + 1;
  const lineEndIndex = value.indexOf("\n", selectionEnd);
  const lineEnd = lineEndIndex === -1 ? value.length : lineEndIndex;
  const block = value.slice(lineStart, lineEnd);
  const bulleted = block
    .split("\n")
    .map((line) => (line.startsWith("- ") ? line : `- ${line}`))
    .join("\n");
  const next = value.slice(0, lineStart) + bulleted + value.slice(lineEnd);
  return { next, cursorStart: lineStart, cursorEnd: lineStart + bulleted.length };
}

function AdTextToolbar({ textareaRef, value, onChange }) {
  const [emojiOpen, setEmojiOpen] = useState(false);

  function apply(transform) {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const result = transform(textarea);
    onChange(result.next);
    // The value prop update above re-renders the textarea; restoring
    // selection has to wait for that, so it's queued on the next tick.
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(result.cursorStart, result.cursorEnd);
    });
  }

  function insertEmoji(emoji) {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const { selectionStart, selectionEnd, value: current } = textarea;
    const next = current.slice(0, selectionStart) + emoji + current.slice(selectionEnd);
    onChange(next);
    const cursor = selectionStart + emoji.length;
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(cursor, cursor);
    });
    setEmojiOpen(false);
  }

  return (
    <div className="relative flex flex-wrap items-center gap-1 rounded-lg border border-black/15 bg-gray-50 p-1">
      <button
        type="button"
        title="Bold"
        aria-label="Bold"
        onClick={() => apply((ta) => wrapSelection(ta, "**", "**", "bold text"))}
        className="flex size-8 items-center justify-center rounded-md text-brand-charcoal hover:bg-black/5"
      >
        <Bold className="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Italic"
        aria-label="Italic"
        onClick={() => apply((ta) => wrapSelection(ta, "*", "*", "italic text"))}
        className="flex size-8 items-center justify-center rounded-md text-brand-charcoal hover:bg-black/5"
      >
        <Italic className="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Underline"
        aria-label="Underline"
        onClick={() => apply((ta) => wrapSelection(ta, "__", "__", "underlined text"))}
        className="flex size-8 items-center justify-center rounded-md text-brand-charcoal hover:bg-black/5"
      >
        <Underline className="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Bullet list"
        aria-label="Bullet list"
        onClick={() => apply(bulletSelection)}
        className="flex size-8 items-center justify-center rounded-md text-brand-charcoal hover:bg-black/5"
      >
        <List className="size-4" aria-hidden="true" />
      </button>
      <div className="relative">
        <button
          type="button"
          title="Emoji"
          aria-label="Insert emoji"
          aria-expanded={emojiOpen}
          onClick={() => setEmojiOpen((o) => !o)}
          className="flex size-8 items-center justify-center rounded-md text-brand-charcoal hover:bg-black/5"
        >
          <Smile className="size-4" aria-hidden="true" />
        </button>
        {emojiOpen && (
          <>
            <button
              type="button"
              aria-label="Close emoji picker"
              className="fixed inset-0 z-10 cursor-default"
              onClick={() => setEmojiOpen(false)}
            />
            <div className="absolute left-0 top-full z-20 mt-1 flex w-48 flex-wrap gap-1 rounded-lg border border-black/10 bg-white p-2 shadow-lg">
              {EMOJI_OPTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => insertEmoji(emoji)}
                  className="flex size-8 items-center justify-center rounded-md text-lg hover:bg-black/5"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const STATUS_TONE = {
  SENDING: "warning",
  COMPLETED: "success",
};

const RECIPIENT_STATUS_TONE = {
  PENDING: "default",
  SENT: "success",
  FAILED: "danger",
};

// CUSTOMER rows have a real account/order history (see Customer in
// schema.prisma); NEWSLETTER rows are footer "Join Our Email List" signups
// with no account at all (NewsletterSubscriber) — this badge is the only
// thing distinguishing the two in the recipient picker below.
const SOURCE_TONE = {
  CUSTOMER: "info",
  NEWSLETTER: "gold",
};
const SOURCE_LABEL = {
  CUSTOMER: "Customer",
  NEWSLETTER: "Newsletter",
};

function formatDateTime(value) {
  return new Date(value).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function ComposeAndRecipients({ onSent }) {
  const [subject, setSubject] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [image, setImage] = useState(null);
  const bodyTextareaRef = useRef(null);

  const [recipients, setRecipients] = useState(null);
  const [recipientsError, setRecipientsError] = useState(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selected, setSelected] = useState(new Set());

  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  // The send itself happens in the background on the API (see
  // advertisements.routes.js's runAdvertisementSend) — this id drives a poll
  // of GET /advertisements/:id so the "Sending…" banner actually updates to a
  // final sent/failed count instead of sitting on the initial message forever.
  const [pendingSendId, setPendingSendId] = useState(null);
  const [pendingSendStatus, setPendingSendStatus] = useState(null);

  const loadRecipients = useCallback((q) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    api
      .get(`/advertisements/recipients${params.toString() ? `?${params}` : ""}`)
      .then((data) => setRecipients(data.recipients))
      .catch((err) => setRecipientsError(err instanceof ApiClientError ? err.message : "Failed to load recipients."));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    loadRecipients(debouncedSearch);
  }, [debouncedSearch, loadRecipients]);

  useEffect(() => {
    if (!pendingSendId) return undefined;
    let cancelled = false;

    function poll() {
      api
        .get(`/advertisements/${pendingSendId}`)
        .then((data) => {
          if (cancelled) return;
          setPendingSendStatus(data.advertisement);
          if (data.advertisement.status === "COMPLETED") {
            setPendingSendId(null);
            onSent();
          }
        })
        .catch(() => {
          // A transient failure to check status shouldn't clear the banner —
          // the next poll tick just tries again.
        });
    }

    poll();
    const interval = setInterval(poll, SEND_STATUS_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [pendingSendId, onSent]);

  function toggleOne(email) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(email)) next.delete(email);
      else next.add(email);
      return next;
    });
  }

  function toggleAllVisible() {
    if (!recipients) return;
    const visibleEmails = recipients.map((r) => r.email);
    const allSelected = visibleEmails.every((email) => selected.has(email));
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        visibleEmails.forEach((email) => next.delete(email));
      } else {
        visibleEmails.forEach((email) => next.add(email));
      }
      return next;
    });
  }

  const allVisibleSelected = Boolean(recipients?.length) && recipients.every((r) => selected.has(r.email));

  async function handleSend(e) {
    e.preventDefault();
    setError(null);

    if (!subject.trim() || !bodyText.trim()) {
      setError("Subject and message are both required.");
      return;
    }
    if (selected.size === 0) {
      setError("Select at least one recipient.");
      return;
    }
    if (selected.size > MAX_RECIPIENTS) {
      setError(`You can send to at most ${MAX_RECIPIENTS} recipients at a time — you selected ${selected.size}.`);
      return;
    }

    setSubmitting(true);
    try {
      const data = await api.post("/advertisements/send", {
        subject: subject.trim(),
        bodyText: bodyText.trim(),
        imageUrl: image?.url ?? null,
        imagePublicId: image?.publicId ?? null,
        recipientEmails: Array.from(selected),
      });
      setSubject("");
      setBodyText("");
      setImage(null);
      setSelected(new Set());
      setPendingSendStatus(null);
      setPendingSendId(data.advertisementId);
      onSent();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to send advertisement.");
    } finally {
      setSubmitting(false);
    }
  }

  const columns = [
    {
      key: "select",
      header: (
        <input
          type="checkbox"
          checked={allVisibleSelected}
          onChange={toggleAllVisible}
          aria-label="Select all visible customers"
          className="size-4 accent-brand-red"
        />
      ),
      render: (r) => (
        <input
          type="checkbox"
          checked={selected.has(r.email)}
          onChange={() => toggleOne(r.email)}
          aria-label={`Select ${r.name || r.email}`}
          className="size-4 accent-brand-red"
        />
      ),
    },
    { key: "name", header: "Name", render: (r) => r.name || <span className="text-brand-charcoal/40">—</span> },
    { key: "email", header: "Email" },
    {
      key: "source",
      header: "Source",
      render: (r) => <Badge tone={SOURCE_TONE[r.source] ?? "default"}>{SOURCE_LABEL[r.source] ?? r.source}</Badge>,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-4">
        <div>
          <h2 className="text-base font-semibold text-brand-charcoal">Compose advertisement</h2>
          <p className="mt-1 text-sm text-brand-charcoal/60">
            Write the message customers will receive by email, and optionally attach an image.
          </p>
        </div>

        <form onSubmit={handleSend} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-brand-charcoal" htmlFor="ad-subject">
              Subject
            </label>
            <input
              id="ad-subject"
              required
              maxLength={200}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. This weekend only: 20% off all sofas"
              className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-brand-charcoal" htmlFor="ad-body">
              Message
            </label>
            <AdTextToolbar textareaRef={bodyTextareaRef} value={bodyText} onChange={setBodyText} />
            <textarea
              id="ad-body"
              ref={bodyTextareaRef}
              required
              maxLength={5000}
              rows={6}
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              placeholder="Type the advertisement text…"
              className="w-full resize-y rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
            />
            <p className="text-xs text-brand-charcoal/50">
              Use the toolbar above for bold, italics, underline, bullet points, and emoji — it renders styled in the
              email customers receive.
            </p>
          </div>

          <AdImagePicker image={image} onChange={setImage} />

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          {pendingSendId && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              {pendingSendStatus
                ? `Sending… ${pendingSendStatus.sentCount + pendingSendStatus.failedCount}/${pendingSendStatus.recipientCount} done`
                : "Starting send…"}
            </p>
          )}
          {!pendingSendId && pendingSendStatus && (
            <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
              Sent to {pendingSendStatus.sentCount} customer{pendingSendStatus.sentCount === 1 ? "" : "s"}
              {pendingSendStatus.failedCount > 0 ? ` (${pendingSendStatus.failedCount} failed)` : ""}.
            </p>
          )}

          <Button type="submit" icon={Send} disabled={submitting} className="self-start">
            {submitting ? "Sending…" : `Send to ${selected.size} selected`}
          </Button>
        </form>
      </Card>

      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-brand-charcoal">Recipients</h2>
            <p className="mt-1 text-sm text-brand-charcoal/60">
              {selected.size} of {recipients?.length ?? 0} selected — each customer is listed once even if they have
              both an online and in-store record. Newsletter signups (footer email list, no account) are tagged
              separately.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-brand-charcoal/40" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email"
              aria-label="Search customers by name or email"
              className="w-full rounded-lg border border-black/15 bg-white py-2 pl-9 pr-3 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
            />
          </div>
        </div>

        {recipientsError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{recipientsError}</p>}

        <DataTable
          columns={columns}
          rows={recipients}
          emptyMessage={debouncedSearch ? "No recipients match your search." : "No recipients yet."}
          stickyScrollbar
        />
      </Card>
    </div>
  );
}

// Keyed by advertisementId from the parent (see History below) so opening a
// different row remounts this with fresh state, rather than resetting
// detail/error inside an effect.
function RecipientDetailModal({ advertisementId, onClose }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!advertisementId) return;
    api
      .get(`/advertisements/${advertisementId}`)
      .then((data) => setDetail(data.advertisement))
      .catch((err) => setError(err instanceof ApiClientError ? err.message : "Failed to load details."));
  }, [advertisementId]);

  return (
    <Modal open={Boolean(advertisementId)} onClose={onClose} title={detail?.subject || "Advertisement"}>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {!detail && !error && <p className="text-sm text-brand-charcoal/60">Loading…</p>}
      {detail && (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-brand-charcoal/60">
            Sent by {detail.createdByName} on {formatDateTime(detail.createdAt)}
          </p>
          <div className="flex flex-wrap gap-2">
            <Badge tone="success">{detail.sentCount} sent</Badge>
            {detail.failedCount > 0 && <Badge tone="danger">{detail.failedCount} failed</Badge>}
            <Badge tone={STATUS_TONE[detail.status] ?? "default"}>{detail.status}</Badge>
          </div>
          <div className="max-h-80 overflow-y-auto rounded-lg border border-black/10">
            <table className="w-full text-sm">
              <tbody>
                {detail.recipients.map((r) => (
                  <tr key={r.email} className="border-b border-black/5 last:border-0">
                    <td className="px-3 py-2 text-brand-charcoal">
                      {r.name || <span className="text-brand-charcoal/40">—</span>}
                    </td>
                    <td className="px-3 py-2 text-brand-charcoal/70">{r.email}</td>
                    <td className="px-3 py-2 text-right">
                      <Badge tone={RECIPIENT_STATUS_TONE[r.status] ?? "default"}>{r.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Modal>
  );
}

function History({ reloadToken }) {
  const [history, setHistory] = useState(null);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    api
      .get("/advertisements")
      .then((data) => setHistory(data.advertisements))
      .catch((err) => setError(err instanceof ApiClientError ? err.message : "Failed to load history."));
  }, [reloadToken]);

  const columns = [
    { key: "subject", header: "Subject" },
    {
      key: "recipients",
      header: "Recipients",
      render: (ad) => (
        <span>
          {ad.sentCount}/{ad.recipientCount} sent{ad.failedCount > 0 ? `, ${ad.failedCount} failed` : ""}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (ad) => <Badge tone={STATUS_TONE[ad.status] ?? "default"}>{ad.status}</Badge>,
    },
    { key: "createdByName", header: "Sent by" },
    { key: "createdAt", header: "Date", render: (ad) => formatDateTime(ad.createdAt) },
    {
      key: "actions",
      header: "",
      render: (ad) => (
        <Button variant="outline" size="sm" onClick={() => setSelectedId(ad.id)}>
          View
        </Button>
      ),
    },
  ];

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-base font-semibold text-brand-charcoal">Send history</h2>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <DataTable columns={columns} rows={history} emptyMessage="No advertisements sent yet." stickyScrollbar />
      <RecipientDetailModal key={selectedId} advertisementId={selectedId} onClose={() => setSelectedId(null)} />
    </Card>
  );
}

function AdvertisementContent() {
  const [reloadToken, setReloadToken] = useState(0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Advertisement" subtitle="Send advertisement emails to your customers" />
      <ComposeAndRecipients onSent={() => setReloadToken((t) => t + 1)} />
      <History reloadToken={reloadToken} />
    </div>
  );
}

export default function AdvertisementPage() {
  return (
    <RequireAuth permission="advertisements:send">
      <AdvertisementContent />
    </RequireAuth>
  );
}
