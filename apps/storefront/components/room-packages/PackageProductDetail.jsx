import Image from "next/image";
import { CheckCircle2 } from "lucide-react";
import Container from "@/components/ui/Container";
import Price from "@/components/ui/Price";

// Static product-detail-style page for a furniture package (e.g.
// /shop/pluto-deluxe-whole-home-edition). Visually matches the real product
// detail page's layout (image + name/price/overview column, see
// ProductDetailPage in app/shop/[...slug]/page.jsx) but intentionally
// simplified to name/price/image/overview+highlights only — these packages
// have no backing Product/ProductVariant rows, so there's no stock, SKU,
// variant picker, cart/checkout wiring, or reviews here, unlike a real
// product page. `overview` is a plain paragraph and `highlights` a flat list
// of short strings — pre-structured by the caller rather than parsed from
// markdown, since the raw per-package copy supplied for these pages uses
// block-level `###`/`-` syntax InlineMarkdown doesn't parse (it only handles
// inline **bold**/_italic_).
export default function PackageProductDetail({ name, price, image, overview, highlights }) {
  return (
    <div className="pb-10">
      <Container className="grid grid-cols-1 gap-10 pt-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-start lg:gap-14">
        <div className="relative aspect-4/3 w-full overflow-hidden rounded-2xl border border-brand-charcoal/10 bg-brand-cream shadow-sm">
          <Image
            src={image}
            alt={name}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover"
          />
        </div>

        <div className="flex flex-col gap-6">
          <h1 className="font-display text-2xl leading-tight font-bold text-brand-charcoal sm:min-h-18 sm:text-3xl">
            {name}
          </h1>

          <div className="flex flex-col gap-4 rounded-2xl border border-brand-charcoal/10 bg-white p-5 shadow-sm">
            <Price price={price} size="lg" />
          </div>
        </div>
      </Container>

      {(overview || highlights?.length > 0) && (
        <Container className="mt-12 border-t border-brand-charcoal/10 pt-10 sm:mt-14 sm:pt-12">
          <h2 className="font-display text-xl font-semibold text-brand-charcoal sm:text-2xl">
            Overview &amp; Features
          </h2>

          {overview && (
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
              {overview}
            </p>
          )}

          {highlights?.length > 0 && (
            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
        </Container>
      )}
    </div>
  );
}
