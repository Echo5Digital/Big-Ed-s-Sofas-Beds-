"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import PackageReviewPanel from "@/components/room-packages/PackageReviewPanel";

const TABS = ["Items", "Description", "Highlights", "Review"];

// Static tab panel for a package detail page. No fetching, no routing — just
// local tab-switch state over props already supplied by the page (rooms,
// overview text, highlights list). The Review tab renders PackageReviewPanel,
// a visual-only review form — see that component for why it doesn't call the
// real reviews API.
export default function PackageTabs({ overview, highlights, rooms }) {
  const [activeTab, setActiveTab] = useState(TABS[0]);

  return (
    <div className="overflow-hidden rounded-2xl border border-brand-charcoal/10 bg-white shadow-sm">
      <div
        role="tablist"
        aria-label="Package details"
        className="flex gap-1 overflow-x-auto border-b border-brand-charcoal/10 bg-brand-cream/50 p-1.5 sm:gap-2 sm:p-2"
      >
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={`shrink-0 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors sm:px-6 sm:py-3 sm:text-base ${
              activeTab === tab
                ? "bg-white text-brand-red-dark shadow-sm ring-1 ring-brand-charcoal/10"
                : "text-brand-charcoal/60 hover:text-brand-charcoal"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="p-5 sm:p-8">
        {activeTab === "Items" && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            {rooms.map((room) => (
              <div
                key={room.name}
                className="flex flex-col gap-3 rounded-xl border border-brand-charcoal/10 bg-brand-cream/40 p-5"
              >
                <p className="border-b border-brand-charcoal/10 pb-2.5 text-xs font-bold tracking-wide text-brand-red uppercase">
                  {room.name}
                </p>
                <ul className="flex flex-col gap-2.5">
                  {room.items.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-brand-charcoal/80">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-red" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {activeTab === "Description" && (
          <p className="max-w-3xl whitespace-pre-line text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            {overview}
          </p>
        )}

        {activeTab === "Highlights" && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {highlights.map((highlight) => (
              <div
                key={highlight}
                className="flex items-start gap-2.5 rounded-xl border border-brand-charcoal/10 bg-brand-cream/40 p-4"
              >
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-green-700" aria-hidden="true" />
                <p className="text-sm text-brand-charcoal/80">{highlight}</p>
              </div>
            ))}
          </div>
        )}

        {activeTab === "Review" && <PackageReviewPanel />}
      </div>
    </div>
  );
}
