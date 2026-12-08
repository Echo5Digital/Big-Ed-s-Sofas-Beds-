import Image from "next/image";
import Container from "@/components/ui/Container";

// Image-background hero for /blog, modeled on ShopPageHero's text-only,
// center-aligned, no-mascot pattern. Sized to 70vh (with a min-height floor
// so it never gets too short to read on small phones in landscape), using
// big_ed_blog.webp — already a dark, moody interior shot — as the backdrop,
// shown with no overlay so the image stays fully visible. The gold title and
// white subtitle keep their own drop-shadow for legibility.
export default function BlogPageHero({ title, subtitle }) {
  return (
    <section className="relative min-h-80 overflow-hidden bg-brand-charcoal sm:min-h-96 sm:h-[70vh]">
      <div className="absolute inset-0 h-full w-full">
        <Image
          src="/big_ed_blog.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
      </div>

      <Container className="relative flex min-h-80 flex-col items-center justify-center gap-3 py-10 text-center sm:min-h-96 sm:h-[70vh]">
        <h1 className="max-w-xl font-display text-3xl font-bold text-brand-gold drop-shadow-md sm:text-5xl">
          {title}
        </h1>
        {subtitle && (
          <p className="max-w-xl text-base text-white/90 drop-shadow-md sm:text-lg">{subtitle}</p>
        )}
      </Container>
    </section>
  );
}
