import Image from "next/image";
import Link from "next/link";
import { Phone, MapPin } from "lucide-react";
import Container from "@/components/ui/Container";
import Button from "@/components/ui/Button";
import RoomPackagesHero from "@/components/room-packages/RoomPackagesHero";
import PackageProductCard from "@/components/room-packages/PackageProductCard";
import FaqSection from "@/components/room-packages/FaqSection";
import { siteConfig } from "@/lib/mock-data/site-config";
import { getSiteUrl } from "@/lib/siteUrl";
import { buildOrganizationNode } from "@/lib/structuredData";

export const metadata = {
  title: "5-Room Furniture Packages in Houston | Big Ed's Sofas & Beds",
  description:
    "Explore five-room furniture packages at Big Ed's Sofas & Beds. Compare furniture for living rooms, bedrooms, dining areas and more.",
  alternates: { canonical: "/shop/room-packages/5-room" },
};

const fiveRoomPackages = [
  {
    name: "The Complete Home Package",
    price: 4499,
    image: "/5-room_big_ed.webp",
    href: "/shop/complete-home-package",
    roomCount: 5,
  },
  {
    name: "The Signature Living Package",
    price: 4899,
    image: "/5-room_big_ed-2.webp",
    href: "/shop/signature-living-package",
    roomCount: 5,
  },
  {
    name: "The Ultimate Home Collection",
    price: 5499,
    image: "/5-room_big_ed-3.webp",
    href: "/shop/ultimate-home-collection",
    roomCount: 5,
  },
];

// Mirrors each package's own overview copy (see app/shop/complete-home-package,
// signature-living-package, and ultimate-home-collection) — the main pieces
// per room, not re-derived here, so a package-detail edit and this table can
// drift unless both are kept in sync by hand.
const comparisonRows = [
  {
    package: "Complete Home",
    href: "/shop/complete-home-package",
    livingRoom: "Sofa, loveseat, coffee table, TV stand",
    masterBedroom: "King bed, nightstands, dresser",
    additionalRooms: "Bedroom 2, dining room, guest bedroom",
    price: "$4,499",
  },
  {
    package: "Signature Living",
    href: "/shop/signature-living-package",
    livingRoom: "Modular sectional, accent chair, coffee table, TV console",
    masterBedroom: "King bed, nightstands, dresser",
    additionalRooms: "Bedroom 2, dining room, home office",
    price: "$4,899",
  },
  {
    package: "Ultimate Home",
    href: "/shop/ultimate-home-collection",
    livingRoom: "Sectional, accent chair, coffee table, console",
    masterBedroom: "King bed, nightstands, dresser",
    additionalRooms: "Bedroom 2, dining room, guest bedroom",
    price: "$5,499",
  },
];

const choosingGuidance = [
  {
    title: "List the rooms you want to furnish",
    description:
      "Decide whether you need furniture for additional bedrooms, a guest room, a dining area or a home office.",
  },
  {
    title: "Measure each space",
    description:
      "Check room dimensions, doorways and furniture placement areas before selecting larger pieces.",
  },
  {
    title: "Consider your household's needs",
    description: "Think about seating capacity, sleeping arrangements and storage requirements.",
  },
  {
    title: "Review the included pieces",
    description: "Check the exact furniture, quantities, sizes and finishes listed in each package.",
  },
  {
    title: "Consider your existing furniture",
    description: "Choose a package that complements the pieces you plan to keep.",
  },
];

const faqs = [
  {
    question: "What does a five-room furniture package include?",
    answer:
      "A five-room furniture package includes selected furniture for five separate rooms. Depending on the package, this may include a living room setup, bedroom furniture, a dining set and furniture for an additional room. Check each package description for its exact contents.",
  },
  {
    question: "How is a five-room package different from a three-room package?",
    answer:
      "A five-room package covers five rooms, while a three-room package covers three. The number of individual furniture pieces can vary in both options. Compare the room lists and included furniture to understand which package suits your home.",
  },
  {
    question: "Can I choose which five rooms are included?",
    answer:
      "The room combinations depend on the available package. Contact Big Ed's to ask whether any room selections or furniture substitutions are available.",
  },
  {
    question: "Are mattresses included in five-room furniture packages?",
    answer:
      "Mattress inclusion depends on the individual package. Review the product details or contact the store to confirm which mattress options, if any, are included.",
  },
  {
    question: "Does Big Ed's deliver five-room furniture packages?",
    answer:
      "Big Ed's offers delivery within 25 miles of its Houston showroom. Contact the store with your complete street address to confirm delivery eligibility for your purchase.",
  },
];

function FaqJsonLd({ siteUrl }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    url: `${siteUrl}/shop/room-packages/5-room`,
    publisher: buildOrganizationNode(siteUrl),
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

export default function FiveRoomPackagesPage() {
  const siteUrl = getSiteUrl();

  return (
    <div>
      <FaqJsonLd siteUrl={siteUrl} />

      <RoomPackagesHero
        title="Five-Room Furniture Packages for Your Home"
        subtitle="Furnishing several rooms in your home? Big Ed's Sofas & Beds offers five-room furniture package options that bring together furniture for multiple living spaces. From comfortable living room seating to bedroom sets, dining furniture and additional essentials, explore combinations designed to help you furnish more of your home."
        image="/Big_ED_5_room_package.webp"
        overlayVariant="strong"
      />

      {/* Intro / explore packages */}
      <section aria-labelledby="explore-heading" className="relative bg-white py-12 sm:py-16">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-brand-charcoal/4 to-transparent"
        />
        <Container className="relative">
          <div className="flex flex-col items-start gap-3 sm:max-w-3xl">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-brand-gold sm:w-10" />
              <span className="inline-flex items-center rounded-full bg-brand-red px-3 py-1 text-xs font-bold tracking-widest text-white uppercase">
                Five Rooms
              </span>
            </div>
            <h2 id="explore-heading" className="font-serif-heading text-2xl font-bold tracking-tight text-brand-charcoal sm:text-3xl">
              Explore Our Five-Room Packages
            </h2>
            <p className="text-sm text-brand-charcoal/70 sm:text-base">
              Compare the furniture included in each package, review the room-by-room details and
              find an option that suits your space and everyday needs. Furnishing fewer rooms?{" "}
              <Link href="/shop/room-packages/3-room" className="font-semibold text-brand-red hover:underline">
                Browse our three-room furniture packages
              </Link>{" "}
              or see the full{" "}
              <Link href="/shop/room-packages" className="font-semibold text-brand-red hover:underline">
                room packages overview
              </Link>
              .
            </p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3">
            {fiveRoomPackages.map((pkg) => (
              <PackageProductCard key={pkg.name} pkg={pkg} showBadge={false} imageFit="contain" />
            ))}
          </div>

          <div className="mt-8 flex justify-center">
            <Button href="/shop" variant="outline" size="md">
              View More Furniture
            </Button>
          </div>
        </Container>
      </section>

      {/* Comparison table */}
      <section aria-labelledby="compare-heading" className="bg-brand-cream py-12 sm:py-16">
        <Container>
          <div className="flex flex-col items-start gap-3 sm:max-w-3xl">
            <span className="inline-flex items-center rounded-full bg-brand-red/10 px-3 py-1 text-xs font-bold tracking-wide text-brand-red uppercase">
              Compare Packages
            </span>
            <h2 id="compare-heading" className="font-serif-heading text-2xl font-bold tracking-tight text-brand-charcoal sm:text-3xl">
              Compare Our Five-Room Furniture Packages
            </h2>
            <p className="text-sm text-brand-charcoal/70 sm:text-base">
              Each package offers a different furniture combination. Compare the room coverage and
              included pieces before choosing.
            </p>
          </div>

          {/* Phones: each package is a tap-to-expand card (same details/summary
              accordion pattern as FaqSection) so the room-by-room breakdown is
              still reachable without forcing a wide scrollable table. sm+
              swaps to the original full comparison table. */}
          <div className="mt-8 flex flex-col gap-3 sm:hidden">
            {comparisonRows.map((row) => (
              <details
                key={row.package}
                className="group overflow-hidden rounded-2xl border border-brand-charcoal/10 bg-white shadow-sm open:border-brand-red/30"
              >
                <summary className="flex cursor-pointer list-none items-center gap-3 p-4 marker:content-none">
                  <div className="flex-1">
                    <Link
                      href={row.href}
                      className="font-semibold text-brand-charcoal hover:text-brand-red-dark hover:underline"
                    >
                      {row.package}
                    </Link>
                    <p className="mt-0.5 font-bold text-brand-charcoal">{row.price}</p>
                  </div>
                  <span
                    className="flex size-8 shrink-0 items-center justify-center rounded-full border border-brand-charcoal/20 text-brand-charcoal transition-transform duration-200 group-open:rotate-45 group-open:border-brand-red group-open:text-brand-red"
                    aria-hidden="true"
                  >
                    +
                  </span>
                </summary>
                <div className="flex flex-col gap-3 border-t border-brand-charcoal/10 px-4 py-4 text-sm">
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-brand-charcoal/50 uppercase">
                      Living Room
                    </p>
                    <p className="text-brand-charcoal/80">{row.livingRoom}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-brand-charcoal/50 uppercase">
                      Master Bedroom
                    </p>
                    <p className="text-brand-charcoal/80">{row.masterBedroom}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-brand-charcoal/50 uppercase">
                      Additional Rooms
                    </p>
                    <p className="text-brand-charcoal/80">{row.additionalRooms}</p>
                  </div>
                  <Link
                    href={row.href}
                    className="mt-1 inline-flex items-center justify-center rounded-full border border-brand-charcoal/20 px-4 py-2 text-xs font-semibold text-brand-charcoal transition-colors hover:border-brand-red/40 hover:text-brand-red-dark"
                  >
                    View Package
                  </Link>
                </div>
              </details>
            ))}
          </div>

          <div className="mt-8 hidden overflow-hidden rounded-2xl border border-brand-charcoal/10 bg-white shadow-sm sm:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-brand-charcoal/10 bg-brand-charcoal text-white">
                  <th scope="col" className="px-6 py-4 font-display text-sm font-semibold">
                    Package
                  </th>
                  <th scope="col" className="px-6 py-4 font-display text-sm font-semibold">
                    Living Room
                  </th>
                  <th scope="col" className="px-6 py-4 font-display text-sm font-semibold">
                    Master Bedroom
                  </th>
                  <th scope="col" className="px-6 py-4 font-display text-sm font-semibold">
                    Additional Rooms
                  </th>
                  <th scope="col" className="px-6 py-4 font-display text-sm font-semibold">
                    Price
                  </th>
                  <th scope="col" className="px-6 py-4 font-display text-sm font-semibold">
                    <span className="sr-only">View Package</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-charcoal/10">
                {comparisonRows.map((row, index) => (
                  <tr
                    key={row.package}
                    className={index % 2 === 1 ? "bg-brand-cream/40" : undefined}
                  >
                    <td className="px-6 py-4 align-top">
                      <Link
                        href={row.href}
                        className="font-semibold text-brand-charcoal hover:text-brand-red-dark hover:underline"
                      >
                        {row.package}
                      </Link>
                    </td>
                    <td className="px-6 py-4 align-top text-brand-charcoal/75">{row.livingRoom}</td>
                    <td className="px-6 py-4 align-top text-brand-charcoal/75">{row.masterBedroom}</td>
                    <td className="px-6 py-4 align-top text-brand-charcoal/75">{row.additionalRooms}</td>
                    <td className="px-6 py-4 align-top">
                      <span className="font-bold text-brand-charcoal">{row.price}</span>
                    </td>
                    <td className="px-6 py-4 align-top">
                      <Link
                        href={row.href}
                        className="inline-flex items-center justify-center rounded-full border border-brand-charcoal/20 px-4 py-2 text-sm font-semibold text-brand-charcoal transition-colors hover:border-brand-red/40 hover:text-brand-red-dark"
                      >
                        View Package
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Container>
      </section>

      {/* How to Choose + Delivery */}
      <section className="bg-white">
        <div className="grid grid-cols-1 lg:grid-cols-2">
          {/* How to Choose */}
          <div className="bg-white py-12 sm:py-16 lg:py-20">
            <div className="mx-auto w-full max-w-xl px-4 sm:px-6 lg:ml-auto lg:mr-0 lg:max-w-none lg:pr-10 lg:pl-10 xl:pr-14 xl:pl-14">
              <div className="flex flex-col items-start gap-1.5">
                <div className="flex items-center gap-3">
                  <span className="h-px w-8 bg-brand-gold" aria-hidden="true" />
                  <span className="text-xs font-bold tracking-wide text-brand-red uppercase">
                    How to Choose
                  </span>
                </div>
                <h2 className="font-serif-heading text-2xl font-bold tracking-tight text-brand-charcoal sm:text-3xl">
                  What to Consider Before Choosing a Five-Room Package
                </h2>
                <p className="text-sm text-brand-charcoal/70 sm:text-base">
                  A five-room package can help you plan furniture for several spaces together.
                  Before making a choice, consider these points.
                </p>
              </div>

              <ul className="mt-8 flex flex-col gap-3">
                {choosingGuidance.map((item, index) => (
                  <li
                    key={item.title}
                    className="flex items-start gap-4 rounded-xl border border-brand-charcoal/10 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_20px_-12px_rgba(15,23,42,0.1)]"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-red/10 text-sm font-bold text-brand-red-dark">
                      {index + 1}
                    </span>
                    <p className="pt-0.5 text-sm text-brand-charcoal/80 sm:text-base">
                      <span className="font-semibold text-brand-charcoal">{item.title}:</span>{" "}
                      {item.description}
                    </p>
                  </li>
                ))}
              </ul>

              <div className="mt-8 flex flex-col items-start gap-4 border-t border-brand-charcoal/10 pt-8">
                <p className="text-sm text-brand-charcoal/70 sm:text-base">
                  Want to browse furniture by room instead? Explore our{" "}
                  <Link href="/shop/living-room" className="font-semibold text-brand-red hover:underline">
                    living room
                  </Link>
                  ,{" "}
                  <Link href="/shop/bedroom" className="font-semibold text-brand-red hover:underline">
                    bedroom
                  </Link>
                  ,{" "}
                  <Link href="/shop/dining" className="font-semibold text-brand-red hover:underline">
                    dining room
                  </Link>{" "}
                  and{" "}
                  <Link href="/shop/office" className="font-semibold text-brand-red hover:underline">
                    home office
                  </Link>{" "}
                  furniture collections, or ask about{" "}
                  <Link href="/financing" className="font-semibold text-brand-red hover:underline">
                    furniture financing
                  </Link>{" "}
                  before you buy.
                </p>
                <Button href="/shop" variant="outline" size="md" className="shrink-0">
                  Browse Individual Furniture
                </Button>
              </div>
            </div>
          </div>

          {/* Delivery */}
          <div className="bg-brand-charcoal py-12 sm:py-16 lg:py-20">
            <div className="mx-auto flex w-full max-w-xl flex-col items-start gap-8 px-4 sm:px-6 lg:mr-auto lg:ml-0 lg:max-w-none lg:items-start lg:pr-10 lg:pl-10 xl:pr-14 xl:pl-14">
              <div className="flex flex-col items-start gap-1.5">
                <div className="flex items-center gap-3">
                  <span className="h-px w-8 bg-brand-gold" aria-hidden="true" />
                  <span className="text-xs font-bold tracking-wide text-brand-gold uppercase">
                    Delivery
                  </span>
                </div>
                <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                  Furniture Delivery from Big Ed&rsquo;s Sofas &amp; Beds
                </h2>
                <p className="text-sm text-white/70 sm:text-base">
                  Big Ed&rsquo;s Sofas &amp; Beds offers furniture delivery within 25 miles of its
                  Houston showroom. Delivery eligibility depends on your street address and the
                  items included in your purchase. Contact our team with your complete address to
                  check delivery availability.
                </p>
              </div>

              <div className="relative aspect-2/1 w-full overflow-hidden rounded-xl border border-brand-gold/20 bg-white/5 shadow-[0_12px_32px_-16px_rgba(0,0,0,0.6)]">
                <Image
                  src="/Big Ed’s Sofa Delivery.webp"
                  alt="Big Ed's delivery van with the Big Ed's mascot giving a thumbs up next to wrapped furniture"
                  fill
                  sizes="(max-width: 1024px) 90vw, 40vw"
                  className="object-contain p-4"
                />
              </div>

              <div className="flex w-full flex-col items-start gap-4 rounded-xl bg-white/5 p-5 ring-1 ring-white/10 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex items-start gap-2.5 text-sm text-white/80">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-brand-gold" aria-hidden="true" />
                  <span>
                    {siteConfig.address.line1}
                    <br />
                    {siteConfig.address.line2}
                  </span>
                </p>
                <Button href={siteConfig.phoneHref} variant="gold" size="md" icon={Phone}>
                  Call to Check Delivery Availability
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <FaqSection faqs={faqs} />

      {/* Closing CTA */}
      <section className="relative overflow-hidden border-t-4 border-brand-gold bg-brand-charcoal py-14 sm:py-20">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_0%_0%,rgba(247,191,50,0.18),transparent_55%),radial-gradient(ellipse_at_100%_100%,rgba(179,8,19,0.25),transparent_55%)]"
        />

        <Container className="relative flex flex-col items-center gap-4 text-center">
          <h2 className="font-display text-2xl font-bold text-brand-gold sm:text-3xl">
            Furnish More of Your Home with Big Ed&rsquo;s
          </h2>
          <p className="max-w-xl text-sm text-white/80 sm:text-base">
            Explore five-room furniture combinations and find the pieces that work for your living
            spaces. Compare the available packages or contact our team for help with your
            selection.
          </p>

          <div className="mt-1 flex flex-col items-center gap-2 rounded-full bg-white/5 px-5 py-3 ring-1 ring-white/10 sm:flex-row sm:gap-4">
            <span className="flex items-center gap-2 text-sm text-white/90">
              <MapPin className="size-4 shrink-0 text-brand-gold" aria-hidden="true" />
              {siteConfig.address.line1}, {siteConfig.address.line2}
            </span>
            <span className="hidden h-4 w-px bg-white/20 sm:block" aria-hidden="true" />
            <a
              href={siteConfig.phoneHref}
              className="flex items-center gap-2 text-sm font-semibold text-brand-gold hover:underline"
            >
              <Phone className="size-4 shrink-0" aria-hidden="true" />
              {siteConfig.phone}
            </a>
          </div>
        </Container>
      </section>
    </div>
  );
}
