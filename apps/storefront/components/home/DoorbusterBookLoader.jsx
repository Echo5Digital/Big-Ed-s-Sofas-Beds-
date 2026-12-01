"use client";

import dynamic from "next/dynamic";

// Loaded client-side only, below the fold (after HeroBanner, TrustStrip,
// FeaturedProducts, DealsBanner in app/page.jsx) — deferring its hydration
// keeps the carousel's observer/timer setup off the initial critical
// rendering path. ssr:false requires this wrapper to live in a Client
// Component (DoorbusterDeals.jsx, which renders it, is a Server Component).
// The placeholder reserves the same footprint (px-12/py-6 wrapper +
// aspect-4/3 stage) so there's no layout shift once it mounts.
const DoorbusterBook = dynamic(() => import("@/components/home/DoorbusterBook"), {
  ssr: false,
  loading: () => (
    <div className="relative w-full overflow-hidden px-12 py-6 sm:px-20 sm:py-10">
      <div className="mx-auto aspect-4/3 w-[80%] max-w-xl sm:aspect-16/10 sm:w-[58%] lg:w-[46%]" aria-hidden="true" />
    </div>
  ),
});

export default DoorbusterBook;
