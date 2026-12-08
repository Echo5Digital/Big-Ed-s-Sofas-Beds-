import Image from "next/image";
import { Phone } from "lucide-react";
import Container from "@/components/ui/Container";
import { siteConfig } from "@/lib/mock-data/site-config";

// FAQ section built to match a supplied reference design: the room-packages
// photo (big-ed-shop-room-packages.webp) as a visible full-bleed backdrop, a
// left column — held in its own frosted-glass panel so it reads as one
// aligned surface against the photo instead of floating text — containing
// eyebrow + heading + subtext + a dark "call us" strip, and a right column of
// numbered accordion rows with a circular +/rotate indicator. Stacks to a
// single column on mobile (heading panel first, accordion below).
export default function FaqSection({ faqs }) {
  return (
    <section className="relative overflow-hidden bg-brand-cream py-12 sm:py-16">
      <Image
        src="/big-ed-shop-room-packages.webp"
        alt=""
        fill
        sizes="100vw"
        className="object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-white/55 via-white/35 to-white/15" />

      <Container className="relative">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-2 lg:gap-14">
          <div className="flex flex-col justify-between gap-6 rounded-2xl border-t-4 border-brand-gold bg-white/70 p-6 shadow-[0_8px_24px_-12px_rgba(23,23,23,0.2)] ring-1 ring-white/60 backdrop-blur-sm sm:p-8">
            <div className="flex flex-col gap-5">
              <div className="flex items-center gap-3">
                <span className="h-px w-8 bg-brand-red sm:w-10" />
                <span className="font-sans text-xs font-bold tracking-[0.2em] text-brand-red uppercase sm:text-sm">
                  Need a Hand?
                </span>
              </div>

              <h2 className="font-display text-3xl leading-[1.05] font-extrabold tracking-tight text-brand-charcoal sm:text-4xl lg:text-5xl">
                Frequently Asked Questions
              </h2>

              <p className="max-w-sm text-sm text-brand-charcoal/80 sm:text-base">
                Get answers about our furniture packages, delivery and payment options.
              </p>
            </div>

            <div className="flex flex-col gap-4 rounded-xl bg-brand-charcoal p-5 shadow-lg sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div className="flex items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-gold text-brand-charcoal">
                  <Phone className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs text-white/70">Still have questions?</p>
                  <p className="font-display text-lg font-bold text-brand-gold sm:text-xl">
                    {siteConfig.phone}
                  </p>
                </div>
              </div>
              <a
                href={siteConfig.phoneHref}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-red px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-red-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red-dark"
              >
                <Phone className="size-4 shrink-0" aria-hidden="true" />
                <span>Call Us</span>
              </a>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            {faqs.map((faq, index) => (
              <details
                key={faq.question}
                name="room-packages-faq"
                className="group rounded-2xl border-t-4 border-brand-gold/60 bg-white p-4 shadow-[0_8px_24px_-12px_rgba(23,23,23,0.2)] ring-1 ring-brand-charcoal/5 open:border-brand-gold sm:p-5"
              >
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-4 font-semibold text-brand-charcoal marker:content-none">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-red text-sm font-bold text-white sm:size-9">
                    {index + 1}
                  </span>
                  <span className="flex-1 text-sm sm:text-base">{faq.question}</span>
                  <span
                    className="flex size-8 shrink-0 items-center justify-center rounded-full border border-brand-charcoal/20 text-brand-charcoal transition-transform duration-200 group-open:rotate-45 group-open:border-brand-red group-open:text-brand-red"
                    aria-hidden="true"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 pl-12 text-sm text-brand-charcoal/70 sm:pl-13">{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
