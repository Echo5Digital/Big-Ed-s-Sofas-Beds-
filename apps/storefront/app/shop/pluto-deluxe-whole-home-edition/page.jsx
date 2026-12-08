import PackageProductDetail from "@/components/room-packages/PackageProductDetail";
import { siteConfig } from "@/lib/mock-data/site-config";

export const metadata = {
  title: "Pluto Deluxe Whole-Home Edition | Big Ed's Sofas & Beds",
  description:
    "Pluto Deluxe Whole-Home Edition — a reversible sectional, move-in bed and dining set bundled together at Big Ed's Sofas & Beds.",
  alternates: { canonical: "/shop/pluto-deluxe-whole-home-edition" },
};

const highlights = [
  "Solid structural framing built for longevity",
  "Easy-to-clean, wear-resistant finish & fabrics",
  "Direct factory wholesale pricing — no retail markups",
  "100% Brand new in box with factory warranty",
  "Available for same-day store pickup or delivery",
  "Easy 90-100 day buyout financing eligible",
];

export default function PlutoDeluxeWholeHomeEditionPage() {
  return (
    <PackageProductDetail
      name="Pluto Deluxe Whole-Home Edition – Reversible Sectional, Move-In Bed & Dining Set"
      price={999}
      image="/3-room-1.webp"
      overview={`Furnish your living room, master bedroom and dining room together with the Pluto Deluxe Whole-Home Edition. The living room suite centers on the Pluto Modular Sectional Sofa, a high-value compact sectional with high-density foam seating, an interchangeable chaise layout and durable, easy-care dark charcoal/gray fabric — ergonomic cushion support and matching accent pillows included. The master bedroom suite pairs with the Essential Upholstered Bed Frame, a sleek low-profile queen platform bed designed for easy assembly and strong mattress support, with a heavy-duty slat support system (box spring optional) and a designer tufted finish. The dining room suite rounds out the set with an Apartment Dining Table & Chairs, a cozy 4-chair dining set scaled for breakfast nooks, townhomes and apartments, with an easy-wipe resilient surface and padded seating for four.

This package also includes $0 down financing available (apply online in minutes, no credit needed), fast local delivery and in-home setup with same-week scheduling, and whole-home bundle savings versus buying each piece separately. Visit our ${siteConfig.address.line1}, ${siteConfig.address.line2} showroom to see the fabrics and test the cushion comfort in person.`}
      highlights={highlights}
    />
  );
}
