import Image from "next/image";
import Container from "@/components/ui/Container";

// Image-background hero for /contact. Big_ED_Contact.webp already has a dark
// panel baked into its left side (same technique as RoomPackagesHero's
// banners), so at sm+ (where object-cover keeps that panel in frame) no
// gradient scrim is layered on top — it would only darken the photo
// unnecessarily. On phones object-cover crops the panel mostly out of frame,
// leaving the text over bright couch/pillow fabric, so a bottom-up gradient
// (mobile-only, same technique as RoomPackagesHero) keeps it legible there.
// Text sits left-aligned over that dark panel instead of centered.
export default function ContactPageHero({ title, subtitle, image }) {
  return (
    <section className="relative h-[70vh] min-h-80 overflow-hidden bg-brand-charcoal sm:min-h-96">
      <Image
        src={image}
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-brand-charcoal/85 via-brand-charcoal/35 to-transparent sm:hidden" />

      <Container className="relative flex h-full min-h-80 flex-col items-start justify-center gap-4 py-10 text-left sm:min-h-96">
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
