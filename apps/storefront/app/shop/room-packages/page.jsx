import Image from "next/image";
import { Phone, CheckCircle2, MapPin } from "lucide-react";
import Container from "@/components/ui/Container";
import Button from "@/components/ui/Button";
import RoomPackagesHero from "@/components/room-packages/RoomPackagesHero";
import PackageProductCard from "@/components/room-packages/PackageProductCard";
import FaqSection from "@/components/room-packages/FaqSection";
import { siteConfig } from "@/lib/mock-data/site-config";
import { getSiteUrl } from "@/lib/siteUrl";
import { buildOrganizationNode } from "@/lib/structuredData";

export const metadata = {
  title: "Furniture Packages in Houston | Big Ed's Sofas & Beds",
  description:
    "Explore three-room and five-room furniture packages at Big Ed's Sofas & Beds. Compare furniture combinations and find a package for your home.",
  alternates: { canonical: "/shop/room-packages" },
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
    name: "Ivory Cream Bouclé 3-Room Package – Living Sectional, Master Bed & Dining Set",
    price: 2899.99,
    image: "/3-room-3.webp",
    href: "/shop/ivory-cream-boucle-hot-deals-package",
    roomCount: 3,
  },
];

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

const faqs = [
  {
    question: "What is included in a furniture package?",
    answer:
      "Each furniture package includes a selected combination of furniture for multiple rooms. The exact pieces, quantities and room selections vary by package. Check the individual package details to see what is included.",
  },
  {
    question: "Can I choose between three-room and five-room packages?",
    answer:
      "Yes. Big Ed's offers both three-room and five-room package options. Compare the room coverage and furniture included in each package to find the option that suits your needs.",
  },
  {
    question: "Can I purchase individual furniture pieces from a package?",
    answer:
      "Individual product availability depends on the items offered by Big Ed's. Contact the store to ask whether a particular piece is available separately.",
  },
  {
    question: "Does Big Ed's deliver furniture to my area?",
    answer:
      "Big Ed's offers delivery within 25 miles of the showroom. Contact the store with your complete street address to confirm delivery eligibility.",
  },
  {
    question: "How can I learn more about furniture payment options?",
    answer: `Contact Big Ed's Sofas & Beds at ${siteConfig.phone} to ask about available payment options and the terms that apply to your purchase.`,
  },
];

function FaqJsonLd({ siteUrl }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    url: `${siteUrl}/shop/room-packages`,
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

export default function RoomPackagesPage() {
  const siteUrl = getSiteUrl();

  return (
    <div>
      <FaqJsonLd siteUrl={siteUrl} />

      <RoomPackagesHero
        title="Furniture Packages for Every Room in Your Home"
        subtitle="Furnishing multiple rooms doesn't have to mean shopping for every piece separately. Compare furniture combinations and find a setup that works for your home."
      />

      {/* Three-room packages */}
      <section aria-labelledby="three-room-heading" className="relative bg-white py-12 sm:py-16">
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
            <h2 id="three-room-heading" className="font-serif-heading text-2xl font-bold tracking-tight text-brand-charcoal sm:text-3xl">
              Three-Room Furniture Packages
            </h2>
            <p className="text-sm text-brand-charcoal/70 sm:text-base">
              Bring three important spaces together with a coordinated furniture package. Explore
              living room, bedroom and dining room combinations designed to help you furnish more
              of your home in one purchase.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3">
            {threeRoomPackages.map((pkg) => (
              <PackageProductCard key={pkg.name} pkg={pkg} />
            ))}
          </div>

          <div className="mt-8 flex justify-center">
            <Button href="/shop" variant="outline" size="md">
              View More Furniture
            </Button>
          </div>
        </Container>
      </section>

      {/* Five-room packages */}
      <section aria-labelledby="five-room-heading" className="bg-brand-cream py-12 sm:py-16">
        <Container>
          <div className="flex flex-col items-start gap-3 sm:max-w-3xl">
            <div className="flex items-center gap-3">
              <span className="h-px w-8 bg-brand-gold sm:w-10" />
              <span className="inline-flex items-center rounded-full bg-brand-red px-3 py-1 text-xs font-bold tracking-widest text-white uppercase">
                Five Rooms
              </span>
            </div>
            <h2 id="five-room-heading" className="font-serif-heading text-2xl font-bold tracking-tight text-brand-charcoal sm:text-3xl">
              Five-Room Furniture Packages
            </h2>
            <p className="text-sm text-brand-charcoal/70 sm:text-base">
              Furnishing more spaces? Explore five-room combinations that bring together furniture
              for your living room, bedrooms, dining area and additional spaces.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3">
            {fiveRoomPackages.map((pkg) => (
              <PackageProductCard key={pkg.name} pkg={pkg} imageFit="contain" />
            ))}
          </div>

          <div className="mt-8 flex justify-center">
            <Button href="/shop" variant="outline" size="md">
              View More Furniture
            </Button>
          </div>
        </Container>
      </section>

      {/* Buying guidance */}
      <section className="bg-white py-12 sm:py-16">
        <Container>
          <div className="flex flex-col items-start gap-1.5 sm:max-w-3xl">
            <span className="inline-flex items-center rounded-full bg-brand-red/10 px-3 py-1 text-xs font-bold tracking-wide text-brand-red uppercase">
              How to Choose
            </span>
            <h2 className="font-serif-heading text-2xl font-bold tracking-tight text-brand-charcoal sm:text-3xl">
              Find the Right Furniture Package for Your Home
            </h2>
            <p className="text-sm text-brand-charcoal/70 sm:text-base">
              Not sure which package to choose? Start by considering the rooms you want to
              furnish and the furniture you already own.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="group flex flex-col gap-3 rounded-2xl border border-brand-charcoal/10 bg-brand-cream/60 p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-brand-red/30 hover:shadow-xl sm:p-7">
              <span className="inline-flex w-fit items-center rounded-full bg-brand-charcoal px-3 py-1 text-xs font-bold tracking-wide text-white uppercase">
                3-Room Homes
              </span>
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-brand-red" aria-hidden="true" />
                <p className="text-sm text-brand-charcoal/80 sm:text-base">
                  Choose a <span className="font-semibold text-brand-charcoal">three-room package</span> if
                  you want to focus on three main spaces, such as your living room, bedroom and dining room.
                </p>
              </div>
            </div>
            <div className="group flex flex-col gap-3 rounded-2xl border border-brand-charcoal/10 bg-brand-cream/60 p-6 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-brand-red/30 hover:shadow-xl sm:p-7">
              <span className="inline-flex w-fit items-center rounded-full bg-brand-charcoal px-3 py-1 text-xs font-bold tracking-wide text-white uppercase">
                5-Room Homes
              </span>
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-brand-red" aria-hidden="true" />
                <p className="text-sm text-brand-charcoal/80 sm:text-base">
                  Choose a <span className="font-semibold text-brand-charcoal">five-room package</span> if
                  you need furniture for additional bedrooms, a guest room or another living space.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-start gap-4 border-t border-brand-charcoal/10 pt-8 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-xl text-sm text-brand-charcoal/70 sm:text-base">
              Compare the furniture included in each package before making your decision. You can
              also explore individual furniture options to find pieces that suit your space.
            </p>
            <Button href="/shop" variant="outline" size="md" className="shrink-0">
              Browse Individual Furniture
            </Button>
          </div>
        </Container>
      </section>

      {/* Delivery */}
      <section className="relative overflow-hidden bg-brand-charcoal py-12 sm:py-16">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_50%,rgba(247,191,50,0.16),transparent_60%)]"
        />
        <Container className="relative">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:items-center lg:gap-12">
            <div>
              <h2 className="font-display text-xl font-semibold text-brand-gold sm:text-2xl">
                Furniture Delivery
              </h2>
              <p className="mt-2 text-sm text-white/80 sm:text-base">
                Big Ed&rsquo;s Sofas &amp; Beds offers delivery within 25 miles of the showroom.
                Delivery eligibility depends on your specific street address and the items you
                purchase. Contact our team to check whether delivery is available to your location.
              </p>

              <div className="mt-6 rounded-2xl bg-white/5 p-6 ring-1 ring-white/10 sm:p-8">
                <p className="flex items-start gap-2.5 text-sm text-white/90">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-brand-gold" aria-hidden="true" />
                  <span>
                    {siteConfig.address.line1}
                    <br />
                    {siteConfig.address.line2}
                  </span>
                </p>
                <a
                  href={siteConfig.phoneHref}
                  className="mt-3 flex items-center gap-2.5 text-sm font-semibold text-white hover:text-brand-gold"
                >
                  <Phone className="size-4 shrink-0 text-brand-gold" aria-hidden="true" />
                  {siteConfig.phone}
                </a>
                <Button href={siteConfig.phoneHref} variant="gold" size="md" icon={Phone} className="mt-5">
                  Call to Check Delivery Availability
                </Button>
              </div>
            </div>

            <div className="relative mx-auto aspect-square w-full max-w-xs sm:max-w-sm lg:max-w-md">
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-[radial-gradient(ellipse_at_50%_62%,rgba(247,191,50,0.45),rgba(247,191,50,0.12)_45%,transparent_70%)]"
              />
              <Image
                src="/Big-ed-delivery.webp"
                alt="Big Ed's mascot delivering wrapped furniture on a hand truck"
                fill
                sizes="(max-width: 1024px) 50vw, 24rem"
                className="object-contain drop-shadow-[0_18px_30px_rgba(0,0,0,0.45)]"
              />
            </div>
          </div>
        </Container>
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
            Ready to Furnish Your Home?
          </h2>
          <p className="max-w-xl text-sm text-white/80 sm:text-base">
            Explore the available furniture packages and find a combination that works for your
            rooms, space and needs.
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

          <Button href="#three-room-heading" variant="gold" size="lg" className="mt-2">
            Explore Our Furniture Packages
          </Button>
        </Container>
      </section>
    </div>
  );
}
