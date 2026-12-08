import PackageProductDetail from "@/components/room-packages/PackageProductDetail";
import { siteConfig } from "@/lib/mock-data/site-config";

export const metadata = {
  title: "The Ultimate Home Collection | Big Ed's Sofas & Beds",
  description:
    "The Ultimate Home Collection — a larger five-room furniture combination for your living room, master bedroom, second bedroom, dining room and guest bedroom at Big Ed's Sofas & Beds.",
  alternates: { canonical: "/shop/ultimate-home-collection" },
};

const highlights = [
  "Solid structural framing built for longevity",
  "Easy-to-clean, wear-resistant finish & fabrics",
  "Direct factory wholesale pricing — no retail markups",
  "100% Brand new in box with factory warranty",
  "Available for same-day store pickup or delivery",
  "Easy 90-100 day buyout financing eligible",
];

export default function UltimateHomeCollectionPage() {
  return (
    <PackageProductDetail
      name="The Ultimate Home Collection"
      price={5499}
      image="/5-room-3.webp"
      overview={`A larger furniture combination for households looking to furnish five spaces with coordinated pieces and practical everyday furniture. The living room suite includes a large sectional sofa, an accent chair, a coffee table and an entertainment console. The master bedroom suite includes a king-size bed frame, two nightstands and a 6-drawer dresser. The second bedroom includes a queen-size bed frame, two nightstands and a dresser. The dining room includes a 7-piece dining set. The guest bedroom includes a full-size bed frame, a nightstand and a chest of drawers.

This package also includes $0 down financing available (apply online in minutes, no credit needed), fast local delivery and in-home setup with same-week scheduling, and whole-home bundle savings versus buying each piece separately. Visit our ${siteConfig.address.line1}, ${siteConfig.address.line2} showroom to see the fabrics and test the cushion comfort in person.`}
      highlights={highlights}
    />
  );
}
