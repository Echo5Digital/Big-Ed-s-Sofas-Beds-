import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Price from "@/components/ui/Price";

// Product-card-styled tile for a furniture package: same square-image frame
// as ProductCard (components/home/ProductCard.jsx), upgraded with a bolder
// hover treatment (border glow, image zoom, lifted shadow) so these read as
// a premium, catalog-grade tile rather than a plain product card.
// Deliberately NOT a ProductCard reuse though — a package is a bundle across
// multiple categories (living/dining/bedroom), not a single sellable SKU, so
// there's no wishlist heart or add-to-cart/DemoCartProvider wiring here.
// Instead a "N-Room Package" badge marks it as a bundle up front, and the
// footer is the existing "View Package Details" link through to its own
// package page. No overlay label on the image itself — these package photos
// are already busy multi-room collages with their own baked-in room labels,
// so a second overlay on top just competed with them instead of adding
// anything.
export default function PackageProductCard({ pkg, showBadge = true, imageFit = "cover" }) {
  return (
    <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-brand-charcoal/10 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:border-brand-gold/60 hover:shadow-[0_24px_48px_-20px_rgba(23,23,23,0.35)]">
      <div
        className={`relative shrink-0 overflow-hidden bg-brand-cream ${
          imageFit === "contain" ? "aspect-video" : "aspect-square"
        }`}
      >
        <Link
          href={pkg.href}
          className="absolute inset-0 block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red"
        >
          <Image
            src={pkg.image}
            alt={pkg.name}
            fill
            sizes="(max-width: 640px) 50vw, 33vw"
            quality={90}
            className="object-cover transition-transform duration-500 group-hover:scale-110"
          />
        </Link>

        {showBadge && (
          <span className="pointer-events-none absolute left-2 top-2 max-w-[calc(100%-1rem)] truncate rounded-full bg-brand-charcoal px-2 py-1 text-[9px] font-bold tracking-wide text-white uppercase shadow-sm sm:left-2.5 sm:top-2.5 sm:px-2.5 sm:text-[10px]">
            {pkg.roomCount}-Room Package
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3.5 sm:p-4">
        <Link
          href={pkg.href}
          className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold text-brand-charcoal transition-colors hover:text-brand-red-dark focus-visible:outline-none"
        >
          {pkg.name}
        </Link>
        <Price price={pkg.price} size="sm" />

        <Link
          href={pkg.href}
          className="mt-auto flex items-center justify-center gap-2 rounded-full bg-brand-red px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-red-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red-dark"
        >
          <span>View Package Details</span>
          <ArrowRight
            className="size-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      </div>
    </div>
  );
}
