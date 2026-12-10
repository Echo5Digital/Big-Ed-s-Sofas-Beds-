// Live product data (the room rails' "View more" picks), never stale-cached
// — same reasoning as /deals (see app/deals/page.jsx).
export const instant = false;

import PackageDetailPage from "@/components/room-packages/PackageDetailPage";
import { siteConfig } from "@/lib/mock-data/site-config";

export const metadata = {
  title: "The Signature Living Package | Big Ed's Sofas & Beds",
  description:
    "The Signature Living Package — a coordinated five-room furniture combination for your living room, master bedroom, second bedroom, dining room and home office at Big Ed's Sofas & Beds.",
  alternates: { canonical: "/shop/signature-living-package" },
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
    items: ["Modular sectional sofa", "Accent chair", "Coffee table", "TV console"],
  },
  {
    name: "Master Bedroom",
    items: ["King-size bed frame", "Two nightstands", "Dresser with mirror"],
  },
  {
    name: "Bedroom 2",
    items: ["Queen-size bed frame", "Nightstand", "Chest of drawers"],
  },
  {
    name: "Dining Room",
    items: ["7-piece dining set"],
  },
  {
    name: "Home Office",
    items: ["Writing desk", "Office chair", "Storage cabinet"],
  },
];

// Sums to exactly compareAtPrice (4899 * ~1.224 = 5999) — the per-item prices
// are illustrative only (no per-piece pricing exists for these bundles),
// scoped to the package's three main living/sleep/dining pieces.
const itemPrices = [
  { label: "Living Room Suite", price: 2099 },
  { label: "Master Bedroom Suite", price: 2099 },
  { label: "Bedroom 2, Dining Room & Home Office", price: 1801 },
];

export default function SignatureLivingPackagePage() {
  return (
    <PackageDetailPage
      name="The Signature Living Package"
      price={4899}
      compareAtPrice={5999}
      itemPrices={itemPrices}
      images={["/5-room_big_ed-2.webp"]}
      imageFit="contain"
      overview={`Create a welcoming home with coordinated furniture for entertaining, relaxing and making everyday spaces comfortable. The living room suite includes a modular sectional sofa, an accent chair, a coffee table and a TV console. The master bedroom suite includes a king-size bed frame, two nightstands and a dresser with mirror. The second bedroom includes a queen-size bed frame, a nightstand and a chest of drawers. The dining room includes a 7-piece dining set. The home office includes a writing desk, an office chair and a storage cabinet.

This package also includes $0 down financing available (apply online in minutes, no credit needed), fast local delivery and in-home setup with same-week scheduling, and whole-home bundle savings versus buying each piece separately. Visit our ${siteConfig.address.line1}, ${siteConfig.address.line2} showroom to see the fabrics and test the cushion comfort in person.`}
      highlights={highlights}
      rooms={rooms}
    />
  );
}
