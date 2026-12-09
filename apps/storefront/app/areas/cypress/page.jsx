// Live product data (B947 / Elva), never stale-cached — same reasoning as
// /deals (see app/deals/page.jsx).
export const instant = false;

import Image from "next/image";
import Link from "next/link";
import { MapPin, Phone, Sofa, BedDouble, Truck, HelpCircle } from "lucide-react";
import Container from "@/components/ui/Container";
import Button from "@/components/ui/Button";
import SectionHeading from "@/components/ui/SectionHeading";
import SwapRevealCard from "../_components/SwapRevealCard";
import GradientRevealHeading from "../_components/GradientRevealHeading";
import BlurInText from "../_components/BlurInText";
import PackageTicketCard from "../_components/PackageTicketCard";
import { siteConfig } from "@/lib/mock-data/site-config";
import { getSiteUrl } from "@/lib/siteUrl";
import { buildOrganizationNode } from "@/lib/structuredData";
import { getProductBySlug } from "@/lib/api/catalog";
import { normalizeProductForCard } from "@/lib/api/normalize";

export const metadata = {
  title: "Furniture Store Near Cypress, TX | Big Ed's Sofas & Beds",
  description:
    "Explore three-room and five-room furniture packages near Cypress, TX. Browse sofas and bedroom furniture at Big Ed's Houston showroom.",
  alternates: { canonical: "/areas/cypress" },
};

const directionsHref =
  "https://www.google.com/maps/dir/?api=1&origin=Cypress%2C+TX&destination=17535+Tomball+Pkwy%2C+Houston%2C+TX+77064";

const threeRoomCombinationItems = [
  "A sofa or sectional, coffee table and TV stand",
  "A bed frame, nightstands and dresser",
  "A dining table with matching chairs",
];

const fiveRoomCombinationItems = [
  "Living room seating and entertainment furniture",
  "Master bedroom furniture",
  "Additional bedroom furniture",
  "Dining table and chairs",
  "Guest bedroom or home office furniture",
];

const elvaDetails = [
  { label: "Product", detail: "Elva Beige Sectional with Reversible Chaise" },
  { label: "Colour", detail: "Beige" },
  { label: "Material", detail: "Performance fabric" },
  { label: "Dimensions", detail: "118\" x 59\" x 33.5\"H" },
];

const faqs = [
  {
    question: "Is Big Ed's Sofas & Beds located in Cypress, TX?",
    answer:
      "No. The showroom is located at 17535 Tomball Pkwy, Houston, TX 77064. Customers from Cypress and nearby communities can visit the Houston location to explore the available furniture.",
  },
  {
    question: "Where can I find furniture packages near Cypress?",
    answer:
      "You can browse three-room and five-room furniture packages at Big Ed's Sofas & Beds. The package pages provide information about the furniture combinations so you can compare options before contacting the store.",
  },
  {
    question: "Can I see the B947 Bedroom Set and Elva Sectional in the showroom?",
    answer:
      "Display availability can vary. Contact Big Ed's at (832) 960-7923 before visiting to confirm whether the specific products are available to view.",
  },
  {
    question: "Does Big Ed's deliver furniture to Cypress?",
    answer:
      "Big Ed's offers delivery within 25 miles of the Houston showroom. Delivery eligibility depends on your complete street address. Contact the store with your full address to confirm whether delivery is available.",
  },
  {
    question: "Can I purchase individual furniture items instead of a complete package?",
    answer:
      "Yes. You can explore individual products such as bedroom sets and sectional sofas in addition to the multi-room package options. Contact the store if you need help checking a particular product.",
  },
];

function FaqJsonLd({ siteUrl }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    url: `${siteUrl}/areas/cypress`,
    publisher: buildOrganizationNode(siteUrl),
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

export default async function CypressAreaPage() {
  const siteUrl = getSiteUrl();

  const [b947Raw, elvaRaw] = await Promise.all([
    getProductBySlug("b947-5pc-bedroom-set-queen-king").catch(() => null),
    getProductBySlug("elva-beige-sectional-w-reversible-chaise").catch(() => null),
  ]);
  const b947 = b947Raw ? normalizeProductForCard(b947Raw) : null;
  const elva = elvaRaw ? normalizeProductForCard(elvaRaw) : null;

  return (
    <div>
      <FaqJsonLd siteUrl={siteUrl} />

      {/* Hero — wide image banner carrying the full intro content. No dark
          overlay (the source photo already has a plain light wall built in
          for text placement), so copy uses dark charcoal/red/gold instead of
          white to stay readable against it. The text block is positioned as
          a percentage of the viewport (not Container, which caps out at
          1440px and insets from the edge past that point) so it stays
          anchored to the mascot's position in the full-bleed image at every
          screen width instead of drifting at wide viewports. */}
      <section className="relative min-h-[80vh] overflow-hidden bg-brand-cream">
        <div className="absolute inset-0 h-full w-full">
          <Image src="/Cypress_tx_big_ed.webp" alt="" fill priority sizes="100vw" className="object-cover" />
        </div>
        <div className="relative flex min-h-[80vh] flex-col justify-center px-4 py-12 text-left sm:px-[22vw] sm:py-16">
          <div className="w-full sm:max-w-md lg:max-w-lg">
            <span className="inline-flex items-center rounded-full bg-brand-red px-3 py-1 text-xs font-bold tracking-widest text-white uppercase">
              Serving Cypress, TX
            </span>
            <h1 className="mt-4 font-serif-heading text-3xl leading-tight font-bold text-brand-charcoal sm:text-4xl lg:text-5xl">
              Furniture Shopping Near Cypress, TX
            </h1>
            <p className="mt-5 text-sm leading-relaxed text-brand-charcoal/80 sm:text-base">
              Looking for a furniture store near Cypress, TX? Whether you are furnishing a new
              home, updating your living room or planning a complete bedroom setup, Big
              Ed&rsquo;s Sofas &amp; Beds offers furniture options worth exploring.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-brand-charcoal/80 sm:text-base">
              Our showroom is located on Tomball Parkway in Houston, making it a convenient
              shopping destination to consider when comparing furniture options from Cypress and
              nearby communities.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-brand-charcoal/80 sm:text-base">
              If you need furniture for more than one room, start by exploring our{" "}
              <Link href="/shop/room-packages#three-room-heading" className="font-semibold text-brand-red hover:underline">
                three-room
              </Link>{" "}
              and{" "}
              <Link href="/shop/room-packages#five-room-heading" className="font-semibold text-brand-red hover:underline">
                five-room
              </Link>{" "}
              furniture packages. You can also browse individual bedroom sets, sectionals and other furniture
              before planning your showroom visit.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button href="/shop/room-packages" variant="gold" size="md">
                Explore Furniture Packages
              </Button>
              <Button href={directionsHref} variant="outline" size="md">
                Get Directions from Cypress
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Trust / store strip — mirrors TrustStrip's gold-bordered ribbon */}
      <section className="relative z-10 border-t-2 border-brand-gold border-b border-brand-charcoal/10 bg-white shadow-xs">
        <Container>
          <div className="grid grid-cols-1 divide-y divide-brand-charcoal/10 sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
            <a
              href={siteConfig.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-3.5 py-4 transition-colors hover:bg-brand-cream/30 sm:justify-center sm:px-6 sm:py-5"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-red/10 transition-transform duration-200 group-hover:scale-105">
                <MapPin className="size-5 text-brand-red" aria-hidden="true" />
              </span>
              <div className="flex min-w-0 flex-col text-left">
                <span className="text-[11px] font-bold uppercase tracking-wider text-brand-gold-dark">
                  Houston Showroom
                </span>
                <span className="text-sm font-extrabold leading-snug text-brand-charcoal">
                  {siteConfig.address.line1}, {siteConfig.address.line2}
                </span>
              </div>
            </a>
            <a
              href={siteConfig.phoneHref}
              className="group flex items-center gap-3.5 py-4 transition-colors hover:bg-brand-cream/30 sm:justify-center sm:px-6 sm:py-5"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-red/10 transition-transform duration-200 group-hover:scale-105">
                <Phone className="size-5 text-brand-red" aria-hidden="true" />
              </span>
              <div className="flex min-w-0 flex-col text-left">
                <span className="text-[11px] font-bold uppercase tracking-wider text-brand-gold-dark">
                  Call the Store
                </span>
                <span className="text-sm font-extrabold leading-snug text-brand-charcoal">
                  {siteConfig.phone}
                </span>
              </div>
            </a>
            <div className="flex items-center gap-3.5 py-4 sm:justify-center sm:px-6 sm:py-5">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-red/10">
                <Truck className="size-5 text-brand-red" aria-hidden="true" />
              </span>
              <div className="flex min-w-0 flex-col text-left">
                <span className="text-[11px] font-bold uppercase tracking-wider text-brand-gold-dark">
                  Delivery Area
                </span>
                <span className="text-sm font-extrabold leading-snug text-brand-charcoal">
                  Within 25 Miles of the Showroom
                </span>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* Furniture packages — animated gradient heading + blur-in subtitle,
          three "ticket stub" cards (numeral watermark, corner ribbon tag,
          perforation rule) — a deliberately different card style from the
          dark-header/photo-grid cards used elsewhere on this page. */}
      <section aria-labelledby="packages-heading" className="relative bg-brand-cream py-12 sm:py-16">
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <GradientRevealHeading
              id="packages-heading"
              className="font-serif-heading text-2xl font-bold tracking-tight sm:text-3xl"
            >
              Explore Furniture Packages Near Cypress, TX
            </GradientRevealHeading>
            <BlurInText
              className="mt-3 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base"
              text="Furnishing several rooms can involve a lot of individual decisions. You need to choose furniture that fits your rooms, works with your lifestyle and stays within your budget. Furniture packages offer a way to compare grouped combinations for different areas of your home. At Big Ed's Sofas & Beds, you can explore three-room and five-room package options."
            />
          </div>

          <div className="mt-12 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-3">
            <PackageTicketCard
              tag="3 Rooms"
              title="Three-Room Furniture Packages"
              image="/3-room_Big-ed.webp"
              intro="A three-room package is a useful starting point if you are mainly furnishing your living room, master bedroom and dining area."
              listLabel="Depending on the package, the combination may include:"
              items={threeRoomCombinationItems}
              note="Compare the available combinations and check the exact furniture pieces included in each package."
              ctaHref="/shop/room-packages#three-room-heading"
              ctaLabel="Explore Three-Room Packages"
            />

            <PackageTicketCard
              tag="5 Rooms"
              title="Five-Room Furniture Packages"
              image="/5-room_big_ed.webp"
              intro="Need furniture for more areas of your home? A five-room package may be worth considering if you are furnishing multiple bedrooms, a living room, dining area and an additional space."
              listLabel="Sample combinations may include:"
              items={fiveRoomCombinationItems}
              note="The exact combination depends on the selected package. Review the individual product details before making your decision."
              ctaHref="/shop/room-packages#five-room-heading"
              ctaLabel="Explore Five-Room Packages"
            />

            <PackageTicketCard
              tag="Compare"
              title="Compare All Furniture Packages"
              image="/Big_ed_compare.webp"
              intro="Not sure which package suits your home? Compare the available combinations and consider how many rooms you need to furnish, which pieces you already own and what your space can accommodate."
              note="Review every three-room and five-room option side by side before making your decision."
              ctaHref="/shop/room-packages"
              ctaLabel="View All Furniture Packages"
            />
          </div>
        </Container>
      </section>

      {/* Bedroom furniture + sofas/sectionals — large-image cards: image
          shrinks upward on hover to open a text panel beneath it, with a
          one-shot scroll-in tease and a cursor-tracked gold spotlight */}
      <section className="bg-white py-12 sm:py-16">
        <Container>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <SwapRevealCard
              eyebrow="Bedroom furniture"
              title="Explore Bedroom Furniture for Your Home"
              image={b947?.image}
              imageAlt={b947?.name ?? "B947 5-piece bedroom set"}
              badge="B947 – 5-Piece Bedroom Set"
              paragraphs={[
                "Along with complete furniture packages, you can browse individual bedroom furniture options.",
                "The right bedroom set should provide the storage and comfort you need while fitting the available space. Consider the bed size, dresser dimensions, nightstand arrangement and overall style before choosing.",
                "The B947 Bedroom Set is listed in Queen and King sizes. It is an option to consider if you are looking for a coordinated bedroom furniture combination. Check the product listing for the available size and current details.",
              ]}
              ctaHref="/shop/b947-5pc-bedroom-set-queen-king"
              ctaLabel="View B947 – 5-Piece Bedroom Set"
              fallback={<BedDouble className="size-10 text-brand-charcoal/20" aria-hidden="true" />}
            />

            <SwapRevealCard
              eyebrow="Living room furniture"
              title="Browse Sofas and Sectionals"
              image={elva?.image}
              imageAlt={elva?.name ?? "Elva beige sectional with reversible chaise"}
              badge="Elva Beige Sectional"
              paragraphs={[
                "If you are updating your living room, compare different seating styles before making a purchase. Think about how many people need seating, how much floor space is available and whether a standard sofa or sectional works better for your layout.",
                "The Elva Beige Sectional features a neutral beige finish and a reversible chaise design. Its configuration makes it worth considering if you want flexibility when arranging your living room.",
                "Check the product listing for current pricing and availability.",
              ]}
              detailsLabel="Product details:"
              details={elvaDetails}
              ctaHref="/shop/elva-beige-sectional-w-reversible-chaise"
              ctaLabel="View Elva Beige Sectional with Reversible Chaise"
              fallback={<Sofa className="size-10 text-brand-charcoal/20" aria-hidden="true" />}
            />
          </div>
        </Container>
      </section>

      {/* Visit / directions — diagonal dark panel, same technique as ShowroomSection */}
      <section className="relative flex min-h-100 items-center overflow-hidden bg-brand-charcoal py-14 sm:min-h-0 sm:py-20">
        <Image
          src="/Big_Ed’s_Sofas_Beds.webp"
          alt="Big Ed's Sofas & Beds storefront exterior"
          fill
          sizes="100vw"
          className="object-cover"
        />
        <div
          className="absolute inset-y-0 left-0 w-full bg-brand-charcoal/90 sm:w-[56%]"
          style={{ clipPath: "polygon(0 0, 100% 0, 85% 100%, 0 100%)" }}
        />
        <Container className="relative z-10">
          <div className="flex max-w-xl flex-col items-start gap-4 text-left [text-shadow:0_2px_10px_rgb(0_0_0/0.85),0_1px_3px_rgb(0_0_0/0.9)]">
            <h2 className="font-serif-heading leading-tight font-bold tracking-tight text-white">
              <span className="block text-2xl sm:text-3xl">Plan Your Visit</span>
              <span className="block text-3xl text-brand-gold sm:text-4xl">
                From Cypress to Houston
              </span>
            </h2>
            <p className="text-sm text-white sm:text-base">
              Big Ed&rsquo;s Sofas &amp; Beds is located at {siteConfig.address.line1},{" "}
              {siteConfig.address.line2}. Browse the website first, shortlist the furniture you
              like and contact the store to ask about a specific product before making the trip.
            </p>
            <a
              href={siteConfig.phoneHref}
              className="flex items-center gap-2.5 text-sm font-semibold text-white hover:text-brand-gold"
            >
              <Phone className="size-4 shrink-0 text-brand-gold" aria-hidden="true" />
              Store Phone: {siteConfig.phone}
            </a>
            <Link
              href={directionsHref}
              className="mt-2 text-sm font-bold text-brand-gold hover:underline"
            >
              Get Directions from Cypress
            </Link>
          </div>
        </Container>
      </section>

      {/* Delivery — full-bleed map background with a built-in blank zone on
          the left for text, same technique as the hero (no overlay needed,
          dark text reads cleanly against the plain white left half). */}
      <section className="relative min-h-72 overflow-hidden bg-white py-12 sm:min-h-96 sm:py-16">
        <div className="absolute inset-0 h-full w-full">
          <Image
            src="/Furniture Delivery Cypress Big ED.webp"
            alt=""
            fill
            sizes="100vw"
            className="object-cover"
          />
        </div>
        <Container className="relative flex min-h-72 items-center sm:min-h-96">
          <div className="flex w-full max-w-xs flex-col gap-4 rounded-xl bg-white/85 p-5 text-left backdrop-blur-sm sm:max-w-sm sm:bg-transparent sm:p-0 sm:backdrop-blur-none lg:max-w-md">
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-3">
                <span className="h-px w-8 bg-brand-red" aria-hidden="true" />
                <span className="text-xs font-semibold tracking-[0.14em] text-brand-red uppercase">
                  Delivery area
                </span>
              </div>
              <h2 className="font-serif-heading text-2xl font-bold tracking-tight text-brand-charcoal sm:text-3xl">
                Ask About Furniture Delivery to Your Cypress Address
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
              Planning to have your furniture delivered? Big Ed&rsquo;s offers local delivery
              within 25 miles of the showroom. Delivery eligibility depends on your complete street
              address &mdash; if you live in Cypress, contact the store with your full delivery
              address so the team can confirm whether your location is within the delivery area.
            </p>
            <p className="rounded-lg border-l-2 border-brand-gold bg-brand-cream/60 py-2 pl-3 text-xs leading-relaxed text-brand-charcoal/60">
              Do not assume that all addresses within a community have the same delivery
              eligibility. The store needs your actual street address to check.
            </p>
            <Button href={siteConfig.phoneHref} variant="gold" size="md" className="w-fit">
              Call to Check Delivery Availability
            </Button>
          </div>
        </Container>
      </section>

      {/* FAQ */}
      <section className="bg-brand-cream py-12 sm:py-16">
        <Container className="max-w-3xl">
          <SectionHeading align="center" title="Frequently Asked Questions" className="justify-center" />
          <div className="mt-8 flex flex-col divide-y divide-brand-charcoal/10 rounded-2xl border border-brand-charcoal/10 bg-white shadow-sm">
            {faqs.map((faq, index) => (
              <details key={faq.question} name="cypress-faq" className="group px-6 py-1.5">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 py-3.5 font-semibold text-brand-charcoal marker:content-none">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-red/10 text-xs font-bold text-brand-red">
                    {index + 1}
                  </span>
                  {faq.question}
                </summary>
                <p className="mt-1 pb-4 pl-10 text-sm leading-relaxed text-brand-charcoal/75">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </Container>
      </section>

      {/* Closing CTA */}
      <section className="relative overflow-hidden border-t-4 border-brand-gold bg-brand-charcoal py-14 sm:py-20">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_0%_0%,rgba(247,191,50,0.18),transparent_55%),radial-gradient(ellipse_at_100%_100%,rgba(179,8,19,0.25),transparent_55%)]"
        />
        <Container className="relative flex flex-col items-center gap-4 text-center">
          <h2 className="font-display text-2xl font-bold text-brand-gold sm:text-3xl">
            Find Furniture for Your Home at Big Ed&rsquo;s Sofas &amp; Beds
          </h2>
          <p className="max-w-xl text-sm text-white/80 sm:text-base">
            Start with the room packages, browse individual products and contact the team if you
            have questions about product availability or delivery to your Cypress address.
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
