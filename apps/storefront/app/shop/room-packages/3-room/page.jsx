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
  title: "3-Room Furniture Packages in Houston | Big Ed's Sofas & Beds",
  description:
    "Explore three-room furniture packages at Big Ed's Sofas & Beds. Compare living room, bedroom and dining furniture combinations for your home.",
  alternates: { canonical: "/shop/room-packages/3-room" },
};

const threeRoomPackages = [
  {
    name: "Pluto Deluxe Whole-Home Edition – Reversible Sectional, Move-In Bed & Dining Set",
    price: 999,
    image: "/3-room-1.webp",
    href: "/shop/pluto-deluxe-whole-home-edition",
    roomCount: 3,
  },
  {
    name: "Lotus Navy 3-Room Luxury Package – Sectional Sofa, Upholstered Velvet Bed & Dining Set",
    price: 2000,
    image: "/3-room-2.webp",
    href: "/shop/lotus-navy-3-room-package",
    roomCount: 3,
  },
  {
    name: "Ivory Cream Bouclé 3-Room Package – Living Sectional, Master Bed & Dining Set",
    price: 2899.99,
    image: "/3-room-3.webp",
    href: "/shop/ivory-cream-boucle-hot-deals-package",
    roomCount: 3,
  },
];

// Mirrors each package's own "Items" tab (see each page's `rooms` data in
// app/shop/pluto-deluxe-whole-home-edition, lotus-navy-3-room-package, and
// ivory-cream-boucle-hot-deals-package) — the main piece per room, not
// re-derived here, so a package-detail edit and this table can drift unless
// both are kept in sync by hand.
const comparisonRows = [
  {
    package: "Pluto Deluxe Whole-Home Edition",
    href: "/shop/pluto-deluxe-whole-home-edition",
    livingRoom: "Pluto Modular Sectional Sofa",
    bedroom: "Essential Upholstered Bed Frame (Queen)",
    diningRoom: "Apartment Dining Table & Chairs",
    price: "$999",
    compareAtPrice: "$1,249",
  },
  {
    package: "Lotus Navy 3-Room Luxury Package",
    href: "/shop/lotus-navy-3-room-package",
    livingRoom: "Navy Velvet Sectional Sofa",
    bedroom: "Navy Velvet Tufted Bed (King or Queen)",
    diningRoom: "Contemporary Dining Table & Chairs",
    price: "$2,000",
    compareAtPrice: "$2,499",
  },
  {
    package: "Ivory Cream Bouclé 3-Room Package",
    href: "/shop/ivory-cream-boucle-hot-deals-package",
    livingRoom: "Contemporary Bouclé Lounge Sectional",
    bedroom: "Upholstered Designer Bed Frame (Queen or King)",
    diningRoom: "5-Piece Contemporary Dining Set",
    price: "$2,899.99",
    compareAtPrice: "$3,499",
  },
];

const choosingGuidance = [
  {
    title: "Check your room sizes",
    description:
      "Measure your available floor space, doorways and walking areas before choosing larger furniture.",
  },
  {
    title: "Think about everyday use",
    description:
      "Consider how many people will use the sofa, dining table and bedrooms regularly.",
  },
  {
    title: "Compare furniture styles",
    description:
      "Look at colors, finishes and upholstery to see how the pieces work together.",
  },
  {
    title: "Review each package",
    description: "Check the included furniture and quantities before making a purchase.",
  },
];

const faqs = [
  {
    question: "What does a three-room furniture package include?",
    answer:
      "A three-room furniture package includes selected furniture for three separate rooms. Depending on the package, this may include living room seating, bedroom furniture and a dining set. Each package has its own list of included pieces.",
  },
  {
    question: "Does a three-room package mean three pieces of furniture?",
    answer:
      "No. Three-room refers to the number of rooms covered by the package, not the number of furniture pieces. Each room can include several items, such as a sofa, coffee table and TV stand for the living room.",
  },
  {
    question: "Can I choose a different furniture piece for one of the rooms?",
    answer:
      "Furniture substitutions depend on the specific package and its available options. Contact Big Ed's to ask about changing or selecting individual pieces.",
  },
  {
    question: "Are mattresses included in the three-room packages?",
    answer:
      "Mattress inclusion depends on the package. Review the individual package details or contact the store to confirm whether a mattress is included.",
  },
  {
    question: "Can I get a three-room furniture package delivered to my home?",
    answer:
      "Big Ed's offers delivery within 25 miles of its showroom. Share your complete street address with the store to check delivery eligibility.",
  },
];

function FaqJsonLd({ siteUrl }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    url: `${siteUrl}/shop/room-packages/3-room`,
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

export default function ThreeRoomPackagesPage() {
  const siteUrl = getSiteUrl();

  return (
    <div>
      <FaqJsonLd siteUrl={siteUrl} />

      <RoomPackagesHero
        title="Three-Room Furniture Packages for Your Home"
        subtitle="Furnishing three rooms at once? Explore furniture packages from Big Ed's Sofas & Beds and find a combination that suits your home. From comfortable living room seating to bedroom essentials and dining furniture, these packages bring multiple spaces together in one convenient selection."
        image="/Big_ED_3_room_package.webp"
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
                Three Rooms
              </span>
            </div>
            <h2 id="explore-heading" className="font-serif-heading text-2xl font-bold tracking-tight text-brand-charcoal sm:text-3xl">
              Explore Our Three-Room Packages
            </h2>
            <p className="text-sm text-brand-charcoal/70 sm:text-base">
              Compare the furniture included in each package, explore the individual pieces and
              choose the combination that works for your space. Looking to furnish more of your
              home?{" "}
              <Link href="/shop/room-packages/5-room" className="font-semibold text-brand-red hover:underline">
                Browse our five-room furniture packages
              </Link>{" "}
              or see the full{" "}
              <Link href="/shop/room-packages" className="font-semibold text-brand-red hover:underline">
                room packages overview
              </Link>
              .
            </p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3">
            {threeRoomPackages.map((pkg) => (
              <PackageProductCard key={pkg.name} pkg={pkg} showBadge={false} />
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
              Compare Our Three-Room Furniture Packages
            </h2>
            <p className="text-sm text-brand-charcoal/70 sm:text-base">
              Not every home needs the same furniture combination. Use this comparison to see how
              the packages differ.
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
                    <div className="mt-0.5 flex items-baseline gap-2">
                      <span className="font-bold text-brand-charcoal">{row.price}</span>
                      <span className="text-xs text-brand-charcoal/40 line-through">{row.compareAtPrice}</span>
                    </div>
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
                      Bedroom
                    </p>
                    <p className="text-brand-charcoal/80">{row.bedroom}</p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-brand-charcoal/50 uppercase">
                      Dining Room
                    </p>
                    <p className="text-brand-charcoal/80">{row.diningRoom}</p>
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
                    Bedroom
                  </th>
                  <th scope="col" className="px-6 py-4 font-display text-sm font-semibold">
                    Dining Room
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
                    <td className="px-6 py-4 align-top text-brand-charcoal/75">{row.bedroom}</td>
                    <td className="px-6 py-4 align-top text-brand-charcoal/75">{row.diningRoom}</td>
                    <td className="px-6 py-4 align-top">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-bold text-brand-charcoal">{row.price}</span>
                        <span className="text-xs text-brand-charcoal/40 line-through">{row.compareAtPrice}</span>
                      </div>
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

      {/* How to Choose + Delivery — one even 50/50 split so the two topics
          read as a single section instead of two stacked full-width ones.
          Flat two-tone background (white / charcoal) for the overall split,
          with proper card elevation and a gold accent system layered back in
          on top so it doesn't read as flat/bare — restrained rather than
          gradient-blended, but still polished. Stacks to one column on
          mobile, How to Choose first since it's the more decision-relevant
          content. */}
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
                  How to Choose the Right Three-Room Package
                </h2>
                <p className="text-sm text-brand-charcoal/70 sm:text-base">
                  Before choosing a package, consider the furniture you already have and the rooms
                  you want to furnish.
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
                  </Link>{" "}
                  and{" "}
                  <Link href="/shop/dining" className="font-semibold text-brand-red hover:underline">
                    dining room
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

          {/* Delivery — van photo in an elevated card (ring + shadow) rather
              than either a bare frame or a floating glow, so it reads as a
              deliberate panel while staying restrained. */}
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
                  Houston showroom. Delivery availability depends on your specific street address
                  and the items purchased. Contact our team with your address to check whether
                  delivery is available in your area.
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
            Furnish Three Rooms with Big Ed&rsquo;s
          </h2>
          <p className="max-w-xl text-sm text-white/80 sm:text-base">
            Explore the available combinations, compare the included furniture and find a package
            that fits your home. Visit Big Ed&rsquo;s Sofas &amp; Beds or call our team for
            assistance with your furniture selection.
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
