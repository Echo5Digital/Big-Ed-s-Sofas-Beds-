import { formatCurrency } from "@/utils/formatCurrency";

const SIZE_STYLES = {
  lg: { price: "text-3xl", compareAt: "text-base", off: "text-sm" },
  default: { price: "text-lg", compareAt: "text-sm", off: "text-sm" },
  sm: { price: "text-sm", compareAt: "text-xs", off: "text-xs" },
};

// showDiscount surfaces a "X% Off" label next to the strikethrough price —
// opt-in (default off) so existing callers (cart lines, PDP main price) keep
// their current look; only the denser card/listing contexts turn it on.
// showTaxNote appends a small "+ Tax" label after the price — opt-in, used
// only by the product detail page's main price, since `price` here is always
// the tax-exclusive base price (tax is computed separately at checkout from
// each variant's own taxRatePercent).
export default function Price({
  price,
  compareAtPrice,
  size = "default",
  showDiscount = false,
  showTaxNote = false,
}) {
  const styles = SIZE_STYLES[size] ?? SIZE_STYLES.default;
  const discountPercent =
    showDiscount && compareAtPrice && compareAtPrice > price
      ? Math.round(((compareAtPrice - price) / compareAtPrice) * 100)
      : null;

  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className={`${styles.price} font-bold text-brand-charcoal`}>{formatCurrency(price)}</span>
      {showTaxNote && <span className={`${styles.compareAt} text-brand-charcoal/50`}>+ Tax</span>}
      {compareAtPrice && (
        <span className={`${styles.compareAt} text-brand-charcoal/40 line-through`}>
          {formatCurrency(compareAtPrice)}
        </span>
      )}
      {discountPercent !== null && discountPercent > 0 && (
        <span className={`${styles.off} font-semibold text-green-700`}>{discountPercent}% Off</span>
      )}
    </div>
  );
}
