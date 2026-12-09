import Image from "next/image";
import { Check } from "lucide-react";
import Button from "@/components/ui/Button";

// Deliberately not the dark-header/3-photo-grid card used elsewhere on this
// page (or the plain white ProductCard/PackageProductCard style used across
// the rest of the site) — a bolder "ticket stub" treatment: a single
// soft-inset photo instead of a tight collage, a red corner ribbon tag, and
// a dashed "perforation" rule above the CTA to read as a distinct,
// collectible card rather than a generic product tile.
export default function PackageTicketCard({ tag, title, image, intro, listLabel, items, note, ctaHref, ctaLabel }) {
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_16px_40px_-20px_rgba(23,23,23,0.25)] ring-1 ring-brand-charcoal/8 transition-transform duration-300 hover:-translate-y-1.5">
      {/* Corner ribbon tag */}
      <span className="absolute top-4 -right-10 z-10 w-36 rotate-45 bg-brand-red py-1 text-center text-[10px] font-bold tracking-widest text-white uppercase shadow-sm">
        {tag}
      </span>

      <div className="relative px-6 pt-7 sm:px-7">
        <h3 className="font-serif-heading text-lg font-bold tracking-tight text-brand-charcoal sm:text-xl">
          {title}
        </h3>
      </div>

      <div className="relative mt-4 px-6 sm:px-7">
        <div className="relative aspect-4/3 w-full overflow-hidden rounded-xl shadow-md">
          <Image
            src={image}
            alt=""
            fill
            sizes="(max-width: 640px) 90vw, 360px"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </div>
      </div>

      <div className="relative flex flex-1 flex-col gap-3 px-6 pt-5 pb-6 sm:px-7">
        <p className="text-sm leading-relaxed text-brand-charcoal/75">{intro}</p>

        {items && (
          <div className="border-l-2 border-brand-gold pl-4">
            <p className="text-xs font-semibold text-brand-charcoal">{listLabel}</p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {items.map((item) => (
                <li key={item} className="flex items-start gap-2 text-xs leading-relaxed text-brand-charcoal/75">
                  <Check className="mt-0.5 size-3.5 shrink-0 text-brand-red" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {note && <p className="text-sm leading-relaxed text-brand-charcoal/75">{note}</p>}

        {/* Perforation divider */}
        <div
          aria-hidden="true"
          className="mt-auto border-t-2 border-dashed border-brand-charcoal/15 pt-5"
        >
          <Button href={ctaHref} variant="gold" size="md" className="w-full justify-center sm:w-fit">
            {ctaLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
