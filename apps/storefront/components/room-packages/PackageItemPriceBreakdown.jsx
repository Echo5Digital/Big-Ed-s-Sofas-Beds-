import { formatCurrency } from "@/utils/formatCurrency";

// Shows how the struck-through "subtotal" price is made up of the three
// individually-priced room pieces (one per room — see each package page's
// itemPrices). The three rows always sum to exactly the package's
// compareAtPrice, which the displayed/discounted price then undercuts —
// enforced by each page's data, not computed here, so this is purely a
// presentational breakdown.
export default function PackageItemPriceBreakdown({ items }) {
  return (
    <div className="flex flex-col gap-2 border-t border-brand-charcoal/10 pt-4">
      <p className="text-xs font-bold tracking-wide text-brand-charcoal/50 uppercase">Price Breakdown</p>
      <ul className="flex flex-col gap-1.5">
        {items.map((item) => (
          <li key={item.label} className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-brand-charcoal/75">{item.label}</span>
            <span className="shrink-0 font-semibold text-brand-charcoal">{formatCurrency(item.price)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
