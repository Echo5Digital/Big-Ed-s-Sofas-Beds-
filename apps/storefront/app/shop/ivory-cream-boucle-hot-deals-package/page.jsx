import PackageProductDetail from "@/components/room-packages/PackageProductDetail";
import { siteConfig } from "@/lib/mock-data/site-config";

export const metadata = {
  title: "Ivory Cream Bouclé 3-Room Package | Big Ed's Sofas & Beds",
  description:
    "Ivory Cream Bouclé 3-Room Package — a living sectional, master bed and dining set bundled together at Big Ed's Sofas & Beds.",
  alternates: { canonical: "/shop/ivory-cream-boucle-hot-deals-package" },
};

const highlights = [
  "Solid structural framing built for longevity",
  "Easy-to-clean, wear-resistant finish & fabrics",
  "Direct factory wholesale pricing — no retail markups",
  "100% Brand new in box with factory warranty",
  "Available for same-day store pickup or delivery",
  "Easy 90-100 day buyout financing eligible",
];

export default function IvoryCreamBouclePackagePage() {
  return (
    <PackageProductDetail
      name="Ivory Cream Bouclé 3-Room Package – Living Sectional, Master Bed & Dining Set"
      price={2899.99}
      image="/3-room-3.webp"
      overview={`Furnish your living room, master bedroom and dining room together with the Ivory Cream Bouclé 3-Room Package. The living room suite centers on a Contemporary Bouclé Lounge Sectional, offering deep-cushion comfort and durable, resilient upholstery built for modern living and family lounging. The master bedroom suite pairs with an Upholstered Queen or King Size Designer Bed Frame, featuring sturdy platform slat support (no box spring required) and a tufted designer headboard. The dining room suite rounds out the set with a 5-Piece Contemporary Dining Set (table plus four chairs), offering a compact and elegant design with an easy-clean surface and comfortable cushioned seating.

This package also includes $0 down financing available (fast 2-minute online application, no credit needed), fast local delivery and in-home setup delivered directly to your home, and whole-home bundle savings on all three essential rooms at unbeatable showroom prices. Visit our ${siteConfig.address.line1}, ${siteConfig.address.line2} showroom to see this suite in person.`}
      highlights={highlights}
    />
  );
}
