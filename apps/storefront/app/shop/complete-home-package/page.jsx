// Live product data (the room rails' "View more" picks), never stale-cached
// — same reasoning as /deals (see app/deals/page.jsx).
export const instant = false;

import PackageDetailPage from "@/components/room-packages/PackageDetailPage";
import { siteConfig } from "@/lib/mock-data/site-config";

export const metadata = {
  title: "The Complete Home Package | Big Ed's Sofas & Beds",
  description:
    "The Complete Home Package — a coordinated five-room furniture combination for your living room, master bedroom, second bedroom, dining room and guest bedroom at Big Ed's Sofas & Beds.",
  alternates: { canonical: "/shop/complete-home-package" },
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
    items: ["3-seater sofa", "Loveseat", "Coffee table", "TV stand"],
  },
  {
    name: "Master Bedroom",
    items: ["King-size bed frame", "Two nightstands", "Dresser"],
  },
  {
    name: "Bedroom 2",
    items: ["Queen-size bed frame", "Nightstand", "Chest of drawers"],
  },
  {
    name: "Dining Room",
    items: ["Dining table", "Six dining chairs"],
  },
  {
    name: "Guest Bedroom",
    items: ["Queen-size bed frame", "Two-drawer nightstand"],
  },
];

// Sums to exactly compareAtPrice (4499 * ~1.222 = 5499) — the per-item prices
// are illustrative only (no per-piece pricing exists for these bundles),
// scoped to the package's three main living/sleep/dining pieces.
const itemPrices = [
  { label: "Living Room Suite", price: 1899 },
  { label: "Master Bedroom Suite", price: 1899 },
  { label: "Bedroom 2, Dining Room & Guest Bedroom", price: 1701 },
];

export default function CompleteHomePackagePage() {
  return (
    <PackageDetailPage
      name="The Complete Home Package"
      price={4499}
      compareAtPrice={5499}
      itemPrices={itemPrices}
      images={["/5-room_big_ed.webp"]}
      imageFit="contain"
      overview={`A coordinated furniture combination for five key areas of your home, with seating, bedroom furniture and dining essentials. The living room suite includes a 3-seater sofa, a loveseat, a coffee table and a TV stand. The master bedroom suite includes a king-size bed frame, two nightstands and a dresser. The second bedroom includes a queen-size bed frame, a nightstand and a chest of drawers. The dining room includes a dining table with six dining chairs. The guest bedroom includes a queen-size bed frame and a two-drawer nightstand.

This package also includes $0 down financing available (apply online in minutes, no credit needed), fast local delivery and in-home setup with same-week scheduling, and whole-home bundle savings versus buying each piece separately. Visit our ${siteConfig.address.line1}, ${siteConfig.address.line2} showroom to see the fabrics and test the cushion comfort in person.`}
      highlights={highlights}
      rooms={rooms}
    />
  );
}
