import PackageProductDetail from "@/components/room-packages/PackageProductDetail";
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

export default function CompleteHomePackagePage() {
  return (
    <PackageProductDetail
      name="The Complete Home Package"
      price={4499}
      image="/5-room-2.webp"
      overview={`A coordinated furniture combination for five key areas of your home, with seating, bedroom furniture and dining essentials. The living room suite includes a 3-seater sofa, a loveseat, a coffee table and a TV stand. The master bedroom suite includes a king-size bed frame, two nightstands and a dresser. The second bedroom includes a queen-size bed frame, a nightstand and a chest of drawers. The dining room includes a dining table with six dining chairs. The guest bedroom includes a queen-size bed frame and a two-drawer nightstand.

This package also includes $0 down financing available (apply online in minutes, no credit needed), fast local delivery and in-home setup with same-week scheduling, and whole-home bundle savings versus buying each piece separately. Visit our ${siteConfig.address.line1}, ${siteConfig.address.line2} showroom to see the fabrics and test the cushion comfort in person.`}
      highlights={highlights}
    />
  );
}
