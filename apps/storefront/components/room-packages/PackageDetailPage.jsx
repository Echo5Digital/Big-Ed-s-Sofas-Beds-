import { Truck, RotateCcw, ShieldCheck } from "lucide-react";
import Container from "@/components/ui/Container";
import Price from "@/components/ui/Price";
import PackageImageGallery from "@/components/room-packages/PackageImageGallery";
import PackageAddToCartButton from "@/components/room-packages/PackageAddToCartButton";
import PackageItemPriceBreakdown from "@/components/room-packages/PackageItemPriceBreakdown";
import PackageTabs from "@/components/room-packages/PackageTabs";
import PackageRoomRail from "@/components/room-packages/PackageRoomRail";

// Matches the trust-badge strip on a real product detail page (see
// TRUST_BADGES in app/shop/[...slug]/page.jsx) — same copy, reproduced here
// rather than imported since that file doesn't export it.
const TRUST_BADGES = [
  { icon: Truck, label: "Local Delivery Available", detail: "Scheduling confirmed at checkout" },
  { icon: RotateCcw, label: "Easy Returns", detail: "See our returns policy for details" },
  { icon: ShieldCheck, label: "Quality Checked", detail: "Inspected before it leaves our warehouse" },
];

const ROOM_RAILS = [
  { categorySlug: "living-room", roomLabel: "Living Room", viewMoreHref: "/shop/living-room" },
  { categorySlug: "bedroom", roomLabel: "Bed Room", viewMoreHref: "/shop/bedroom" },
  { categorySlug: "dining", roomLabel: "Dining", viewMoreHref: "/shop/dining" },
];

// Static product-detail-style page shared by the three 3-room packages
// (Pluto Deluxe, Lotus Navy, Ivory Cream Bouclé) and the three 5-room
// packages (Complete Home, Signature Living, Ultimate Home) — this layout
// (image/price/add-to-cart/trust strip, 4-tab panel, per-room "View more"
// rails) is scoped to just these six package-detail pages, not the generic
// product PDP. `imageFit="contain"` is passed by the 5-room pages, whose
// photos are wide landscape collages rather than the 3-room pages' ~1:1 ones.
export default function PackageDetailPage({
  name,
  price,
  compareAtPrice,
  itemPrices,
  images,
  imageFit,
  overview,
  highlights,
  rooms,
}) {
  return (
    <div className="pb-10">
      <Container className="grid grid-cols-1 gap-10 pt-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-start lg:gap-14">
        <PackageImageGallery images={images} name={name} imageFit={imageFit} />

        <div className="flex flex-col gap-6">
          <h1 className="font-display text-2xl leading-tight font-bold text-brand-charcoal sm:min-h-18 sm:text-3xl">
            {name}
          </h1>

          <div className="flex flex-col gap-4 rounded-2xl border border-brand-charcoal/10 bg-white p-5 shadow-sm">
            <Price price={price} compareAtPrice={compareAtPrice} size="lg" showDiscount />
            <PackageItemPriceBreakdown items={itemPrices} />
            <PackageAddToCartButton />
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-brand-charcoal/10 bg-brand-cream/60 p-5 sm:grid-cols-3">
            {TRUST_BADGES.map(({ icon: Icon, label, detail }) => (
              <div key={label} className="flex items-start gap-2.5">
                <Icon className="mt-0.5 size-5 shrink-0 text-brand-red-dark" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-brand-charcoal">{label}</p>
                  <p className="text-xs text-brand-charcoal/60">{detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Container>

      <Container className="mt-12 border-t border-brand-charcoal/10 pt-10 sm:mt-14 sm:pt-12">
        <PackageTabs overview={overview} highlights={highlights} rooms={rooms} />
      </Container>

      <Container className="mt-12 flex flex-col gap-10 border-t border-brand-charcoal/10 pt-10 sm:mt-14 sm:gap-12 sm:pt-12">
        {ROOM_RAILS.map((rail) => (
          <PackageRoomRail key={rail.categorySlug} {...rail} seedSalt={`package-${name}-${rail.categorySlug}`} />
        ))}
      </Container>
    </div>
  );
}
