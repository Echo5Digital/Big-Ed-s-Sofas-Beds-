import PackageProductDetail from "@/components/room-packages/PackageProductDetail";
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

export default function SignatureLivingPackagePage() {
  return (
    <PackageProductDetail
      name="The Signature Living Package"
      price={4899}
      image="/5-room-1.webp"
      overview={`Create a welcoming home with coordinated furniture for entertaining, relaxing and making everyday spaces comfortable. The living room suite includes a modular sectional sofa, an accent chair, a coffee table and a TV console. The master bedroom suite includes a king-size bed frame, two nightstands and a dresser with mirror. The second bedroom includes a queen-size bed frame, a nightstand and a chest of drawers. The dining room includes a 7-piece dining set. The home office includes a writing desk, an office chair and a storage cabinet.

This package also includes $0 down financing available (apply online in minutes, no credit needed), fast local delivery and in-home setup with same-week scheduling, and whole-home bundle savings versus buying each piece separately. Visit our ${siteConfig.address.line1}, ${siteConfig.address.line2} showroom to see the fabrics and test the cushion comfort in person.`}
      highlights={highlights}
    />
  );
}
