// Live product data (Milan / Elva), never stale-cached — same reasoning as
// /deals (see app/deals/page.jsx) and /areas/cypress.
export const instant = false;

import Image from "next/image";
import Link from "next/link";
import { MapPin, Phone, Truck, Sofa, Blocks, RotateCw, Check } from "lucide-react";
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
  title: "Furniture Store Near Tomball, TX | Big Ed's Sofas & Beds",
  description:
    "Looking for sectionals near Tomball, TX? Explore modular, reversible and reclining sectional sofas at Big Ed's Sofas & Beds in Houston.",
  alternates: { canonical: "/areas/tomball" },
};

const directionsHref =
  "https://www.google.com/maps/dir/?api=1&origin=Tomball%2C+TX&destination=17535+Tomball+Pkwy%2C+Houston%2C+TX+77064";

const considerationItems = [
  {
    label: "Room dimensions",
    detail: "Measure the available floor space, including walking paths and doorways.",
  },
  {
    label: "Seating needs",
    detail: "Think about how many people regularly use the living room.",
  },
  {
    label: "Chaise placement",
    detail: "Decide whether a fixed or reversible chaise works better for your layout.",
  },
  {
    label: "Furniture configuration",
    detail: "Consider whether a modular design gives you the flexibility you need.",
  },
  {
    label: "Everyday use",
    detail: "Compare upholstery, comfort features and maintenance requirements.",
  },
];

const elvaDetails = [
  { label: "Product", detail: "Elva Beige Sectional with Reversible Chaise" },
  { label: "Colour", detail: "Beige" },
  { label: "Material", detail: "Performance fabric" },
  { label: "Dimensions", detail: "118\" x 59\" x 33.5\"H" },
  { label: "Features", detail: "Reversible chaise, pull-out storage, cupholder and smartphone charging pad" },
];

const comparisonRows = [
  {
    feature: "Configuration",
    modular: "Made up of modular seating pieces",
    reversible: "Includes a chaise that can be positioned on either side",
  },
  {
    feature: "Flexibility",
    modular: "Depends on the available modular pieces",
    reversible: "Offers flexibility in chaise placement",
  },
  {
    feature: "Best for",
    modular: "People who want to explore different seating arrangements",
    reversible: "Homes where the preferred chaise side may change",
  },
  {
    feature: "What to check",
    modular: "Individual module dimensions and configuration options",
    reversible: "Chaise dimensions and available orientation",
  },
];

const faqs = [
  {
    question: "Is Big Ed's Sofas & Beds located in Tomball, TX?",
    answer:
      "No. The showroom is located at 17535 Tomball Pkwy, Houston, TX 77064. Customers from Tomball can visit the Houston location to explore the available furniture.",
  },
  {
    question: "Where can I find sectional sofas near Tomball?",
    answer:
      "You can browse sectional sofas online through Big Ed's Sofas & Beds. The selection includes different styles, such as modular, reversible-chaise and reclining sectionals. Check individual product listings for details and availability.",
  },
  {
    question: "What is the difference between a modular and a reversible-chaise sectional?",
    answer:
      "A modular sectional is made up of seating pieces that can be arranged according to the available configuration. A reversible-chaise sectional has a chaise that can be positioned on either side. The best choice depends on your room layout and seating needs.",
  },
  {
    question: "Can I check whether a specific sectional is available before visiting?",
    answer:
      "Yes. Contact Big Ed's at (832) 960-7923 and ask about the model, colour and configuration you are interested in. Product availability and showroom display options should be confirmed before travelling.",
  },
  {
    question: "Does Big Ed's deliver furniture to Tomball?",
    answer:
      "Big Ed's offers delivery within 25 miles of the Houston showroom. Contact the store with your complete street address to confirm whether delivery is available for your location.",
  },
];

function FaqJsonLd({ siteUrl }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    url: `${siteUrl}/areas/tomball`,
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

export default async function TomballAreaPage() {
  const siteUrl = getSiteUrl();

  const [milanRaw, elvaRaw] = await Promise.all([
    getProductBySlug("milan-beige-modular-sectional").catch(() => null),
    getProductBySlug("elva-beige-sectional-w-reversible-chaise").catch(() => null),
  ]);
  const milan = milanRaw ? normalizeProductForCard(milanRaw) : null;
  const elva = elvaRaw ? normalizeProductForCard(elvaRaw) : null;

  return (
    <div>
      <FaqJsonLd siteUrl={siteUrl} />

      {/* Hero — wide image banner. No dark overlay (the source photo already
          has a plain light wall built in for text placement, same technique
          as /areas/cypress's hero), so copy uses dark charcoal/red/gold
          instead of white to stay readable against it. */}
      <section className="relative min-h-[80vh] overflow-hidden bg-brand-cream">
        <div className="absolute inset-0 h-full w-full">
          <Image src="/Tomball Servica Area BigED.webp" alt="" fill priority sizes="100vw" className="object-cover" />
        </div>
        <Container className="relative flex min-h-[80vh] flex-col justify-center py-12 text-left sm:py-16">
          <div className="w-full sm:max-w-md lg:max-w-lg">
            <span className="inline-flex items-center rounded-full bg-brand-red px-3 py-1 text-xs font-bold tracking-widest text-white uppercase">
              Serving Tomball, TX
            </span>
            <h1 className="mt-4 font-serif-heading text-3xl leading-tight font-bold text-brand-charcoal sm:text-4xl lg:text-5xl">
              Furniture Shopping Near Tomball, TX
            </h1>
            <p className="mt-5 text-sm leading-relaxed text-brand-charcoal/80 sm:text-base">
              Looking for a furniture store near Tomball, TX? If you are updating your living
              room, a sectional sofa can give you comfortable seating while helping you make
              better use of your available space.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-brand-charcoal/80 sm:text-base">
              Big Ed&rsquo;s Sofas &amp; Beds offers different sectional styles to explore,
              including{" "}
              <Link href="/shop/living-room/stationary-sectionals" className="font-semibold text-brand-red hover:underline">
                modular
              </Link>
              ,{" "}
              <Link href="/shop/elva-beige-sectional-w-reversible-chaise" className="font-semibold text-brand-red hover:underline">
                reversible-chaise
              </Link>{" "}
              and{" "}
              <Link href="/shop/living-room/reclining-sectionals" className="font-semibold text-brand-red hover:underline">
                reclining
              </Link>{" "}
              options. Our showroom is located at 17535 Tomball Pkwy in Houston, making it a
              furniture-shopping destination to consider when travelling from Tomball.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-brand-charcoal/80 sm:text-base">
              You can browse sectional styles online, compare product details and contact our
              team before planning your visit.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Button href="/shop/living-room/stationary-sectionals" variant="gold" size="md">
                Browse Sectional Sofas
              </Button>
              <Button href={directionsHref} variant="outline" size="md">
                Get Directions from Tomball
              </Button>
            </div>
          </div>
        </Container>
      </section>

      {/* Trust / store strip — mirrors TrustStrip's gold-bordered ribbon,
          same pattern as /areas/cypress. */}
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

      {/* Explore sectional sofas — intro + "what to consider" checklist */}
      <section aria-labelledby="sectionals-heading" className="relative bg-brand-cream py-12 sm:py-16">
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <GradientRevealHeading
              id="sectionals-heading"
              className="font-serif-heading text-2xl font-bold tracking-tight sm:text-3xl"
            >
              Explore Sectional Sofas Near Tomball, TX
            </GradientRevealHeading>
            <BlurInText
              className="mt-3 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base"
              text="A sectional can work well in a family living room, an open-plan space or a larger entertainment area. However, not every sectional has the same configuration."
            />
          </div>

          <GradientRevealHeading
            as="div"
            className="mx-auto mt-10 max-w-3xl overflow-hidden rounded-2xl border border-brand-charcoal/10 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_16px_40px_-20px_rgba(23,23,23,0.25)]"
          >
            <div className="border-b border-brand-charcoal/10 bg-brand-cream/60 px-6 py-4 sm:px-8">
              <p className="text-sm font-semibold text-brand-charcoal sm:text-base">
                Before choosing one, consider:
              </p>
            </div>
            <ul className="flex flex-col divide-y divide-brand-charcoal/8 px-6 sm:px-8">
              {considerationItems.map((item, index) => (
                <li key={item.label} className="flex items-start gap-4 py-4">
                  <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-red/10 text-xs font-bold text-brand-red">
                    {index + 1}
                  </span>
                  <p className="text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
                    <span className="font-semibold text-brand-charcoal">{item.label}:</span>{" "}
                    {item.detail}
                  </p>
                </li>
              ))}
            </ul>
            <p className="border-t border-brand-charcoal/10 bg-brand-cream/60 px-6 py-4 text-sm leading-relaxed text-brand-charcoal/75 sm:px-8 sm:text-base">
              Here are two sectional options to explore at Big Ed&rsquo;s Sofas &amp; Beds.
            </p>
          </GradientRevealHeading>
        </Container>
      </section>

      {/* Featured sectional sofas — Milan (modular) + Elva (reversible
          chaise), same swap-reveal card treatment as the Cypress bedroom/
          sofa section. */}
      <section className="bg-white py-12 sm:py-16">
        <Container>
          <SectionHeading
            align="center"
            title="Featured Sectional Sofas"
            className="justify-center"
          />
          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <SwapRevealCard
              eyebrow="Modular sectional"
              title="Milan Beige Modular Sectional"
              image={milan?.image}
              imageAlt={milan?.name ?? "Milan beige modular sectional"}
              badge="Milan Beige Modular"
              paragraphs={[
                "The Milan Beige Modular Sectional is an option to consider if you prefer a coordinated modular seating arrangement. Its neutral beige appearance can work with different living room colour schemes.",
                "When comparing modular sectionals, consider the available configuration, overall dimensions and how the pieces fit your room.",
              ]}
              ctaHref="/shop/milan-beige-modular-sectional"
              ctaLabel="Browse the Milan Beige Modular Sectional"
              fallback={<Sofa className="size-10 text-brand-charcoal/20" aria-hidden="true" />}
            />

            <SwapRevealCard
              eyebrow="Reversible-chaise sectional"
              title="Elva Beige Sectional with Reversible Chaise"
              image={elva?.image}
              imageAlt={elva?.name ?? "Elva beige sectional with reversible chaise"}
              badge="Elva Beige Sectional"
              paragraphs={[
                "The Elva Beige Sectional features a reversible chaise, giving you flexibility when arranging your living room. The neutral beige finish can complement a range of interior styles.",
                "Check the product page for current pricing and availability.",
              ]}
              detailsLabel="Product details:"
              details={elvaDetails}
              ctaHref="/shop/elva-beige-sectional-w-reversible-chaise"
              ctaLabel="View Elva Beige Sectional with Reversible Chaise"
              fallback={<Sofa className="size-10 text-brand-charcoal/20" aria-hidden="true" />}
            />
          </div>
          <div className="mt-8 flex justify-center">
            <Button href="/shop/living-room/stationary-sectionals" variant="outline" size="md">
              View All Sectionals
            </Button>
          </div>
        </Container>
      </section>

      {/* Reclining sectionals banner — red/gold gradient CTA, same technique
          as the Cypress "compare all packages" banner, with the mascot cutout
          anchored to the right on larger screens. */}
      <section className="relative overflow-hidden bg-linear-to-br from-brand-red-dark via-brand-red to-black py-10 sm:py-14">
        <Container className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-6">
          <div className="flex flex-col items-start gap-4 text-left">
            <h2 className="font-serif-heading text-2xl font-bold text-white sm:text-3xl">
              Looking for Reclining Sectionals?
            </h2>
            <p className="max-w-xl text-sm text-white/85 sm:text-base">
              If comfort and additional seating features are priorities, explore reclining
              sectionals as well. Reclining models can offer features such as reclining seats,
              power controls, adjustable headrests or built-in entertainment features, depending
              on the model.
            </p>
            <p className="max-w-xl text-sm text-white/70 sm:text-base">
              Compare the product descriptions carefully to understand which features are
              included. Availability and features vary by product.
            </p>
            <Button href="/shop/living-room/reclining-sectionals" variant="gold" size="lg" className="mt-2">
              Explore Reclining Sectionals
            </Button>
          </div>

          <div className="relative mx-auto aspect-4/3 w-full max-w-sm sm:max-w-md lg:max-w-full">
            <Image
              src="/Big ED Reclining Sofa.webp"
              alt="Big Ed's mascot relaxing on a reclining sectional sofa"
              fill
              sizes="(max-width: 1024px) 70vw, 45vw"
              className="object-contain drop-shadow-[0_18px_30px_rgba(0,0,0,0.45)]"
            />
          </div>
        </Container>
      </section>

      {/* Modular vs. reversible-chaise comparison — head-to-head "VS" cards
          instead of a data table, so it reads as a distinct, scannable
          comparison rather than a cramped 3-column grid on mobile. */}
      <section aria-labelledby="comparison-heading" className="relative overflow-hidden bg-brand-charcoal py-12 sm:py-16">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_0%_0%,rgba(247,191,50,0.12),transparent_55%),radial-gradient(ellipse_at_100%_100%,rgba(179,8,19,0.2),transparent_55%)]"
        />
        <Container className="relative">
          <div className="mx-auto max-w-3xl text-center">
            <GradientRevealHeading
              id="comparison-heading"
              className="font-serif-heading text-2xl font-bold text-white! tracking-tight sm:text-3xl"
            >
              Modular vs. Reversible-Chaise Sectionals
            </GradientRevealHeading>
            <BlurInText
              className="mt-3 text-sm leading-relaxed text-white/70 sm:text-base"
              text="Both styles can work well in a living room, but they serve slightly different needs. Here's how to choose."
            />
          </div>

          <div className="relative mx-auto mt-12 grid max-w-4xl grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-6">
            {/* VS badge — centered on the seam between cards at lg:, stacked
                between them on mobile. */}
            <div className="relative flex items-center justify-center lg:absolute lg:top-1/2 lg:left-1/2 lg:z-10 lg:order-0 lg:-translate-x-1/2 lg:-translate-y-1/2">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-full border-4 border-brand-charcoal bg-brand-gold font-poster text-lg text-brand-charcoal shadow-lg">
                VS
              </span>
            </div>

            <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-7 ring-1 ring-white/10 backdrop-blur-sm transition-colors duration-300 hover:bg-white/8 lg:order-first">
              <span className="flex size-12 items-center justify-center rounded-full bg-brand-gold/15">
                <Blocks className="size-6 text-brand-gold" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-serif-heading text-xl font-bold text-white">
                Modular Sectional
              </h3>
              <ul className="mt-5 flex flex-col gap-4">
                {comparisonRows.map((row) => (
                  <li key={row.feature} className="flex items-start gap-3">
                    <Check className="mt-0.5 size-4.5 shrink-0 text-brand-gold" aria-hidden="true" />
                    <p className="text-sm leading-relaxed text-white/80">
                      <span className="font-semibold text-white">{row.feature}:</span>{" "}
                      {row.modular}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/5 p-7 ring-1 ring-white/10 backdrop-blur-sm transition-colors duration-300 hover:bg-white/8 lg:order-last">
              <span className="flex size-12 items-center justify-center rounded-full bg-brand-red/20">
                <RotateCw className="size-6 text-brand-red" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-serif-heading text-xl font-bold text-white">
                Reversible-Chaise Sectional
              </h3>
              <ul className="mt-5 flex flex-col gap-4">
                {comparisonRows.map((row) => (
                  <li key={row.feature} className="flex items-start gap-3">
                    <Check className="mt-0.5 size-4.5 shrink-0 text-brand-red" aria-hidden="true" />
                    <p className="text-sm leading-relaxed text-white/80">
                      <span className="font-semibold text-white">{row.feature}:</span>{" "}
                      {row.reversible}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <p className="mx-auto mt-10 max-w-2xl text-center text-sm leading-relaxed text-white/70 sm:text-base">
            Before purchasing, measure your room and check the product dimensions. A sectional
            that looks suitable online still needs enough space for comfortable movement around
            it. If you would like to spread the cost, ask our team about{" "}
            <Link href="/financing" className="font-semibold text-brand-gold hover:underline">
              furniture payment options
            </Link>
            .
          </p>
        </Container>
      </section>

      {/* Furniture packages — ticket cards, same pattern as /areas/cypress */}
      <section aria-labelledby="packages-heading" className="bg-white py-12 sm:py-16">
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            <h2 id="packages-heading" className="font-serif-heading text-2xl font-bold tracking-tight text-brand-charcoal sm:text-3xl">
              Explore Furniture Packages for Your Home
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
              Although sectional sofas are a popular choice for living rooms, you may also be
              furnishing other areas of your home. Big Ed&rsquo;s Sofas &amp; Beds offers{" "}
              <Link href="/shop/room-packages#three-room-heading" className="font-semibold text-brand-red hover:underline">
                three-room
              </Link>{" "}
              and{" "}
              <Link href="/shop/room-packages#five-room-heading" className="font-semibold text-brand-red hover:underline">
                five-room
              </Link>{" "}
              furniture package options. These can help you compare combinations for living
              rooms, bedrooms and dining areas.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            <PackageTicketCard
              tag="3 Rooms"
              title="Three-Room Furniture Packages"
              image="/3-room_Big-ed.webp"
              intro="Explore combinations designed around three main living areas, such as the living room, master bedroom and dining area."
              ctaHref="/shop/room-packages#three-room-heading"
              ctaLabel="Explore Three-Room Furniture Packages"
            />

            <PackageTicketCard
              tag="5 Rooms"
              title="Five-Room Furniture Packages"
              image="/5-room_big_ed.webp"
              intro="If you need furniture for additional bedrooms or other spaces, compare the five-room package options."
              ctaHref="/shop/room-packages#five-room-heading"
              ctaLabel="Explore Five-Room Furniture Packages"
            />

            <PackageTicketCard
              tag="Compare"
              title="View All Furniture Packages"
              image="/Big_ed_compare.webp"
              intro="Not sure which package suits your home? Compare every three-room and five-room option side by side before making your decision."
              ctaHref="/shop/room-packages"
              ctaLabel="View All Furniture Packages"
            />
          </div>
        </Container>
      </section>

      {/* Visit / directions — diagonal dark panel, same technique as
          ShowroomSection and /areas/cypress. */}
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
                From Tomball to Houston
              </span>
            </h2>
            <p className="text-sm text-white sm:text-base">
              Big Ed&rsquo;s Sofas &amp; Beds is located at {siteConfig.address.line1},{" "}
              {siteConfig.address.line2}. If you are travelling from Tomball, you can browse the
              website before visiting. Shortlist the sectionals you like and{" "}
              <Link href="/contact" className="font-semibold text-brand-gold hover:underline">
                contact the store
              </Link>{" "}
              to ask about a specific model, colour or configuration.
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
              Get Directions from Tomball
            </Link>
          </div>
        </Container>
      </section>

      {/* Delivery — full-bleed map background with a built-in blank zone on
          the left for text, same image and technique as /areas/cypress's
          delivery section (no overlay needed, dark text reads cleanly
          against the plain white left half). */}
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
                Ask About Furniture Delivery to Your Tomball Address
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
              Big Ed&rsquo;s offers local delivery within 25 miles of the showroom.
            </p>
            <p className="text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
              If you live in Tomball, contact the store with your complete street address to
              check whether your location qualifies for delivery. Eligibility depends on the
              actual delivery address, so do not rely on the community name alone.
            </p>
            <p className="rounded-lg border-l-2 border-brand-gold bg-brand-cream/60 py-2 pl-3 text-xs leading-relaxed text-brand-charcoal/60">
              The store team can help confirm delivery availability and explain the applicable
              fees and scheduling.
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
              <details key={faq.question} name="tomball-faq" className="group px-6 py-1.5">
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
            Find the Right Sectional at Big Ed&rsquo;s Sofas &amp; Beds
          </h2>
          <p className="max-w-xl text-sm text-white/80 sm:text-base">
            Whether you prefer a modular design, a reversible chaise or a reclining sectional,
            comparing the available styles can help you find furniture that works for your
            living room.
          </p>
          <p className="max-w-xl text-sm text-white/80 sm:text-base">
            Browse the product listings, check dimensions and features, and contact Big
            Ed&rsquo;s Sofas &amp; Beds if you have questions before visiting.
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
