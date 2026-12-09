import Image from "next/image";
import Container from "@/components/ui/Container";

// Image-background hero, modeled on BlogPageHero's 70vh, center-aligned,
// no-mascot pattern. A dark gradient scrim sits over the background image so
// the gold title and white subtitle stay clearly legible regardless of where
// the photo is busy. Defaults to the /financing background; pass `image` to
// reuse this hero on other professional, mascot-free landing pages.
export default function FinancingPageHero({ title, subtitle, image = "/financing_big_ed's.webp" }) {
  return (
    <section className="relative min-h-80 overflow-hidden bg-brand-charcoal sm:min-h-96 sm:h-[70vh]">
      <div className="absolute inset-0 h-full w-full">
        <Image
          src={image}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-brand-charcoal/80 via-brand-charcoal/55 to-brand-charcoal/80" />
      </div>

      <Container className="relative flex min-h-80 flex-col items-center justify-center gap-4 py-10 text-center sm:min-h-96 sm:h-[70vh]">
        <h1 className="max-w-2xl font-display text-3xl font-bold text-brand-gold drop-shadow-[0_2px_10px_rgba(0,0,0,0.7)] sm:text-5xl">
          {title}
        </h1>
        {subtitle && (
          <p className="max-w-xl text-sm text-white/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)] sm:text-lg">
            {subtitle}
          </p>
        )}
      </Container>
    </section>
  );
}
