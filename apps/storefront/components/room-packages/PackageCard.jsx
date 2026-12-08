import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatCurrency } from "@/utils/formatCurrency";

// One furniture-package card: room-count badge, price badge, per-room
// included-items breakdown and a CTA. Hover lift + shadow + border-color
// shift matches ProductCard's interactive treatment (components/home/ProductCard.jsx)
// so this page feels consistent with the rest of the storefront.
export default function PackageCard({ pkg }) {
  const roomCount = pkg.rooms.length;

  return (
    <div className="group flex h-full flex-col rounded-2xl border border-brand-charcoal/10 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-brand-red/30 hover:shadow-xl sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <span className="inline-flex items-center rounded-full bg-brand-charcoal px-3 py-1 text-xs font-bold tracking-wide text-white uppercase">
          {roomCount}-Room Package
        </span>
        <span className="shrink-0 rounded-full bg-brand-gold px-3 py-1 text-sm font-bold text-brand-charcoal">
          {formatCurrency(pkg.price)}
        </span>
      </div>

      <h3 className="mt-3 font-display text-lg font-semibold text-brand-charcoal transition-colors group-hover:text-brand-red-dark sm:text-xl">
        {pkg.name}
      </h3>

      <p className="mt-2 text-sm text-brand-charcoal/70">{pkg.description}</p>

      <div className="mt-4 flex flex-col gap-3 border-t border-brand-charcoal/10 pt-4">
        {pkg.rooms.map((room) => (
          <div key={room.name}>
            <p className="text-xs font-bold tracking-wide text-brand-red uppercase">{room.name}</p>
            <ul className="mt-1 flex flex-col gap-0.5 text-sm text-brand-charcoal/80">
              {room.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <Link
        href={pkg.href}
        className="mt-5 inline-flex items-center justify-center gap-2 rounded-full bg-brand-red px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-red-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red-dark"
      >
        <span>View Package Details</span>
        <ArrowRight
          className="size-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
    </div>
  );
}
