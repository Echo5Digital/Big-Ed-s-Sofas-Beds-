import Image from "next/image";
import Container from "@/components/ui/Container";

// Hero sized to Room_Packages_BigED.webp's own aspect ratio (2172x724, ~3:1)
// so object-cover never crops the mascot/bedroom scene awkwardly — the same
// technique used by about/page.jsx's hero and HeroBanner. The image's own
// dark panel sits on its left, which is exactly where the copy lands, so a
// lighter gradient suffices (vs. a heavier scrim fighting a bright photo). A
// min-height floor keeps the banner from ever getting too short to read on
// very narrow/short phone viewports where the 3:1 ratio would be shallow.
// image is opt-in (defaults to the hub page's banner) — the 3-room/5-room
// pages pass their own same-ratio banners (Big_ED_3_room_package.webp,
// Big_ED_5_room_package.webp), which share the same dark-left-panel layout
// except where noted below.
//
// overlayVariant is opt-in and defaults to "default" (the base gradient
// only), which is what every dark-left-panel banner needs. Big_ED_5_room_
// package.webp has a bright cream wall behind the copy instead of a dark
// panel, so the 5-room page passes overlayVariant="strong" for a darker,
// further-reaching version of the same gradient (no hard-edged block) so the
// original white/gold text stays legible with a natural fade into the photo.
export default function RoomPackagesHero({
  title,
  subtitle,
  image = "/Room_Packages_BigED.webp",
  overlayVariant = "default",
}) {
  const isStrongOverlay = overlayVariant === "strong";

  return (
    <section className="relative min-h-80 overflow-hidden bg-brand-charcoal sm:aspect-3/1 sm:min-h-0">
      <Image
        src={image}
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover"
      />
      <div
        className={`absolute inset-0 bg-gradient-to-t from-brand-charcoal/90 via-brand-charcoal/50 to-transparent sm:bg-gradient-to-r sm:to-transparent ${
          isStrongOverlay
            ? "sm:from-brand-charcoal/95 sm:via-brand-charcoal/70 sm:via-45% sm:to-70%"
            : "sm:from-brand-charcoal/85 sm:via-brand-charcoal/30"
        }`}
      />

      <Container className="relative flex min-h-80 flex-col items-start justify-center gap-5 py-14 text-left sm:min-h-0">
        <div className="flex items-center gap-3">
          <span className="h-px w-8 bg-brand-gold sm:w-10" />
          <span className="font-sans text-xs font-semibold tracking-[0.2em] text-white uppercase sm:text-sm">
            Big Ed&rsquo;s Sofas &amp; Beds
          </span>
          <span className="h-px w-8 bg-brand-gold sm:w-10" />
        </div>

        <h1 className="max-w-2xl font-display text-4xl leading-[1.05] font-bold tracking-tight text-brand-gold drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)] sm:text-5xl sm:leading-tight lg:text-6xl">
          {title}
        </h1>

        {subtitle && (
          <p className="max-w-xl text-sm text-white/90 drop-shadow-md sm:text-lg">{subtitle}</p>
        )}
      </Container>
    </section>
  );
}
