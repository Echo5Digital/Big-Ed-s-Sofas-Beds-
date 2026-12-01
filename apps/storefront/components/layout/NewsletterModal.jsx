"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Mail } from "lucide-react";
import Button from "@/components/ui/Button";
import { api, ApiClientError } from "@/lib/api/client";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Opened from the footer's "Join Our Email List for Exclusive Deals" button
// (see SiteFooter.jsx) — submits to the public POST /advertisements/subscribers
// endpoint, which stores the signup as a NewsletterSubscriber, never a
// Customer row, so it stays out of every other customer-facing list.
export default function NewsletterModal({ open, onClose }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    function handleKey(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  function handleClose() {
    if (submitting) return;
    onClose();
    // Reset once the close animation/transition has had a moment, so the
    // form doesn't visibly flash back to empty before the modal is gone.
    setTimeout(() => {
      setName("");
      setEmail("");
      setError(null);
      setSubmitted(false);
    }, 200);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Please enter your name.");
      return;
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/advertisements/subscribers", { name: name.trim(), email: email.trim() });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/50" onClick={handleClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="newsletter-modal-title"
        className="relative z-10 w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-6 shadow-xl sm:rounded-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Mail className="size-5 shrink-0 text-brand-red" aria-hidden="true" />
            <h2 id="newsletter-modal-title" className="font-display text-lg font-bold text-brand-charcoal">
              Join Our Email List
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="rounded-full p-1.5 text-brand-charcoal/60 hover:bg-black/5"
          >
            <X className="size-4.5" aria-hidden="true" />
          </button>
        </div>

        {submitted ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-brand-charcoal/80">
              Thanks for signing up! Keep an eye on your inbox for exclusive deals from Big Ed&rsquo;s.
            </p>
            <Button type="button" onClick={handleClose} className="self-start">
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <p className="text-sm text-brand-charcoal/70">
              Sign up for exclusive deals and new arrivals straight to your inbox.
            </p>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="newsletter-name" className="text-sm font-medium text-brand-charcoal">
                Name
              </label>
              <input
                id="newsletter-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="rounded-lg border border-brand-charcoal/20 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="newsletter-email" className="text-sm font-medium text-brand-charcoal">
                Email
              </label>
              <input
                id="newsletter-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-lg border border-brand-charcoal/20 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
              />
            </div>

            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

            <div className="flex gap-3">
              <Button type="submit" disabled={submitting}>
                {submitting ? "Signing up…" : "Submit"}
              </Button>
              <Button type="button" variant="outline" onClick={handleClose} disabled={submitting}>
                Cancel
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
