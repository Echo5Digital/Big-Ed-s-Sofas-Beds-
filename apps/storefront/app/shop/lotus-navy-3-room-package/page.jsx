// Live product data (the room rails' "View more" picks), never stale-cached
// — same reasoning as /deals (see app/deals/page.jsx).
export const instant = false;

import PackageDetailPage from "@/components/room-packages/PackageDetailPage";
import { siteConfig } from "@/lib/mock-data/site-config";

export const metadata = {
  title: "Lotus Navy 3-Room Luxury Package | Big Ed's Sofas & Beds",
  description:
    "Lotus Navy 3-Room Luxury Package — a sectional sofa, upholstered velvet bed and dining set bundled together at Big Ed's Sofas & Beds.",
  alternates: { canonical: "/shop/lotus-navy-3-room-package" },
};

const highlights = [
  "Solid structural framing built for longevity",
  "Easy-to-clean, wear-resistant finish & fabrics",
  "Direct factory wholesale pricing — no retail markups",
  "100% Brand new in box with factory warranty",
  "Available for same-day store pickup or delivery",
  "Easy 90-100 day buyout financing eligible",
];

const rooms = [
  {
    name: "Living Room",
    items: [
      "Navy Velvet Sectional Sofa with chaise",
      "High-density resilient foam seating",
      "Coordinating accent pillows",
    ],
  },
  {
    name: "Bedroom",
    items: [
      "Navy Velvet Tufted Bed (King or Queen)",
      "Upholstered diamond-tufted high-profile headboard",
      "Heavy-duty slat support system (box spring optional)",
    ],
  },
  {
    name: "Dining Room",
    items: [
      "Contemporary Dining Table & Chairs",
      "Faux marble top dining table",
      "Black PU upholstered padded dining chairs",
    ],
  },
];

// Sums to exactly compareAtPrice (2000 * ~1.25 = 2499) — the per-item prices
// are illustrative only (no per-piece pricing exists for these bundles),
// scoped to the package's three main pieces: one per room.
const itemPrices = [
  { label: "Navy Velvet Sectional Sofa", price: 1199 },
  { label: "Navy Velvet Tufted Bed", price: 799 },
  { label: "Contemporary Dining Table & Chairs", price: 501 },
];

export default function LotusNavy3RoomPackagePage() {
  return (
    <PackageDetailPage
      name="Lotus Navy 3-Room Luxury Package – Sectional Sofa, Upholstered Velvet Bed & Dining Set"
      price={2000}
      compareAtPrice={2499}
      itemPrices={itemPrices}
      images={["/3-room-2.webp", "/3-room-2.1.webp", "/3-room-2.2.webp", "/3-room-2.3.jpeg"]}
      overview={`Furnish your living room, master bedroom and dining room together with the Lotus Navy 3-Room Luxury Package. The living room suite centers on a Navy Velvet Sectional Sofa, a deep navy blue plush velvet sectional with chaise and coordinating accent pillows, crafted with high-density resilient foam seating for ultimate family lounging. The master bedroom suite pairs with a Navy Velvet Tufted Bed, featuring an upholstered diamond-tufted high-profile headboard and matching platform bed frame in rich royal navy velvet (King or Queen size compatible), with a heavy-duty slat support system (box spring optional) and a designer tufted finish. The dining room suite rounds out the set with a Contemporary Dining Table & Chairs, featuring a contemporary faux marble top dining table paired with sleek black PU upholstered padded dining chairs, an easy-wipe resilient surface and padded seating for four.

This package also includes $0 down financing available (apply online in minutes, no credit needed), fast local delivery and in-home setup with same-week scheduling, and whole-home bundle savings versus buying each piece separately. Visit our ${siteConfig.address.line1}, ${siteConfig.address.line2} showroom to see the fabrics and test the cushion comfort in person.`}
      highlights={highlights}
      rooms={rooms}
    />
  );
}
