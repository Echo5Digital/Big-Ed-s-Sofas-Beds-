"use client";

import { useState } from "react";
import Image from "next/image";

// Simplified sibling of the real PDP's ProductImageGallery (components/products/ProductImageGallery.jsx)
// — same main-frame + thumbnail-strip interaction, but for a package's fixed
// local image list (no video, no magnifier: these are static illustrative
// photos, not a live product's uploaded media).
export default function PackageImageGallery({ images, name, imageFit = "cover" }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const active = images[activeIndex] ?? images[0];

  return (
    <div className="flex flex-col gap-4">
      <div
        className={`relative w-full overflow-hidden rounded-2xl border border-brand-charcoal/10 bg-brand-cream shadow-sm ${
          imageFit === "contain" ? "aspect-video" : "aspect-4/3"
        }`}
      >
        <Image
          src={active}
          alt={name}
          fill
          priority
          quality={95}
          sizes="(max-width: 1024px) 100vw, 50vw"
          className="object-cover"
        />
      </div>

      {images.length > 1 && (
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {images.map((src, index) => (
            <button
              key={src}
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-label={`Show image ${index + 1} of ${images.length}`}
              aria-pressed={activeIndex === index}
              className={`relative aspect-4/3 h-16 shrink-0 overflow-hidden rounded-lg border-2 bg-brand-cream transition-colors sm:h-20 ${
                activeIndex === index
                  ? "border-brand-red shadow-sm"
                  : "border-brand-charcoal/10 hover:border-brand-charcoal/30"
              }`}
            >
              <Image src={src} alt="" fill quality={95} sizes="120px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
