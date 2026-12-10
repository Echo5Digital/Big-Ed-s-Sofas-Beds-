"use client";

import { useState } from "react";
import { Star } from "lucide-react";

// Visual match for the real product detail page's review form (see
// ReviewsSection.jsx's ReviewStars/StarPicker/ReviewForm), but submit-only
// locally: these packages have no backing Product row, so the real form's
// POST /catalog/products/:slug/reviews would 404 against a package slug.
// Submitting here just shows a confirmation message — no network request,
// nothing persisted — a deliberate product decision, not an oversight.
function StarPicker({ value, onChange }) {
  const [hovered, setHovered] = useState(0);
  const display = hovered || value;

  return (
    <div className="flex items-center gap-1" onMouseLeave={() => setHovered(0)}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          onMouseEnter={() => setHovered(star)}
          aria-label={`Rate ${star} star${star === 1 ? "" : "s"}`}
          aria-pressed={value === star}
          className="p-1.5"
        >
          <Star
            className={`size-6 transition-colors ${display >= star ? "text-brand-gold" : "text-brand-charcoal/20"}`}
            fill="currentColor"
            strokeWidth={0}
          />
        </button>
      ))}
    </div>
  );
}

export default function PackageReviewPanel() {
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [authorEmail, setAuthorEmail] = useState("");
  const [error, setError] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    if (rating < 1) {
      setError("Select a star rating.");
      return;
    }
    setSubmitted(true);
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
      <div className="flex flex-col gap-5">
        <h3 className="font-display text-xl font-semibold text-brand-charcoal">Reviews (0)</h3>
        <p className="text-sm text-brand-charcoal/60">There are no reviews yet for this package.</p>
      </div>

      {submitted ? (
        <div className="rounded-xl border border-green-600/20 bg-green-600/5 p-4 text-sm text-green-800">
          Thanks! Your review has been submitted.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 rounded-2xl border border-brand-charcoal/10 bg-white p-5">
          <div>
            <h3 className="font-display text-base font-bold text-brand-charcoal">Write a Review</h3>
            <p className="mt-1 text-xs text-brand-charcoal/50">
              Fields marked <span className="font-medium text-brand-red">*</span> are required. Your email address is
              never published.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-brand-charcoal">Your rating</span>
            <StarPicker value={rating} onChange={setRating} />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="package-review-body" className="text-sm font-medium text-brand-charcoal">
              Your review <span className="text-brand-red">*</span>
            </label>
            <textarea
              id="package-review-body"
              required
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="rounded-lg border border-brand-charcoal/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="package-review-name" className="text-sm font-medium text-brand-charcoal">
              Name <span className="text-brand-red">*</span>
            </label>
            <input
              id="package-review-name"
              type="text"
              required
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              className="rounded-lg border border-brand-charcoal/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="package-review-email" className="text-sm font-medium text-brand-charcoal">
              Email <span className="text-brand-red">*</span>
            </label>
            <input
              id="package-review-email"
              type="email"
              required
              value={authorEmail}
              onChange={(e) => setAuthorEmail(e.target.value)}
              className="rounded-lg border border-brand-charcoal/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
            />
          </div>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

          <button
            type="submit"
            className="self-start rounded-full bg-brand-red px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark"
          >
            Submit
          </button>
        </form>
      )}
    </div>
  );
}
