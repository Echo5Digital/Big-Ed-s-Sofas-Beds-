"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

// Resting state: heading, one large clear image, button — a clean vertical
// card (heading / image / CTA), nothing split or cramped. The full
// description text sits in a panel directly beneath the image, collapsed to
// zero height at rest (kept in the DOM, not display:none, so it's still
// crawlable/SEO-visible). On hover/focus the image shrinks upward and that
// panel expands open underneath it, pushing the button down slightly; it
// collapses again on mouse-leave.
//
// On first scroll into view, the image gives a one-shot "nudge" shrink-and
// -spring (CSS keyframe, no state) hinting that it's interactive before the
// user ever touches it.
//
// Magic-card effect (Magic UI's MagicCard technique, no external dependency):
// a soft red/gold spotlight glows across the card surface at the cursor, and
// a 1px gradient ring — masked to just the border via mask-composite — glows
// brighter along the edge nearest the pointer, in the site's brand red/gold.
export default function SwapRevealCard({
  eyebrow,
  title,
  image,
  imageAlt,
  badge,
  paragraphs,
  detailsLabel,
  details,
  ctaHref,
  ctaLabel,
  fallback,
}) {
  const [active, setActive] = useState(false);
  const [teased, setTeased] = useState(false);
  const [glowing, setGlowing] = useState(false);
  const cardRef = useRef(null);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || teased) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setTeased(true);
          observer.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [teased]);

  function handlePointerMove(e) {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
    el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
  }

  return (
    <div
      ref={cardRef}
      onMouseEnter={() => {
        setActive(true);
        setGlowing(true);
      }}
      onMouseLeave={() => {
        setActive(false);
        setGlowing(false);
      }}
      onFocus={() => setActive(true)}
      onBlur={() => setActive(false)}
      onMouseMove={handlePointerMove}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-brand-charcoal/10 bg-white p-6 shadow-sm transition-shadow duration-300 hover:shadow-[0_24px_48px_-20px_rgba(23,23,23,0.35)] sm:p-7"
      style={{
        backgroundImage:
          "radial-gradient(320px circle at var(--spot-x, 50%) var(--spot-y, 0%), rgba(247,191,50,0.12), transparent 70%)",
      }}
    >
      {/* Magic border ring — a gradient disc masked down to a 1px outline,
          positioned at the cursor and only painted along the card's edge. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 transition-opacity duration-300"
        style={{
          opacity: glowing ? 1 : 0,
          padding: 1,
          background:
            "radial-gradient(240px circle at var(--spot-x, 50%) var(--spot-y, 0%), var(--color-brand-gold) 0%, var(--color-brand-red) 55%, transparent 75%)",
          WebkitMask:
            "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
          WebkitMaskComposite: "xor",
          maskComposite: "exclude",
        }}
      />

      <span className="relative text-xs font-semibold tracking-[0.14em] text-brand-red uppercase">
        {eyebrow}
      </span>
      <h2 className="relative mt-1.5 font-serif-heading text-xl font-bold tracking-tight text-brand-charcoal sm:text-2xl">
        {title}
      </h2>

      {/* Image — large and clear at rest; shrinks upward on hover to make
          room for the text panel below it. */}
      <div
        className={`relative mt-5 w-full origin-top overflow-hidden rounded-xl bg-brand-cream shadow-md transition-[height] duration-500 ease-out ${
          teased && !active ? "animate-image-tease" : ""
        } ${active ? "h-40 sm:h-44" : "h-64 sm:h-80"}`}
      >
        {image ? (
          <Link href={ctaHref} className="absolute inset-0 block" tabIndex={-1} aria-hidden="true">
            <Image
              src={image}
              alt={imageAlt}
              fill
              sizes="(max-width: 640px) 100vw, 50vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          </Link>
        ) : (
          fallback && (
            <span className="flex size-full items-center justify-center">{fallback}</span>
          )
        )}
        {badge && (
          <span className="pointer-events-none absolute top-3 right-3 max-w-[calc(100%-1.5rem)] truncate rounded-full bg-brand-charcoal-soft/90 px-2.5 py-1 text-[10px] font-bold tracking-wide text-white uppercase shadow-md ring-1 ring-white/10 backdrop-blur-sm">
            {badge}
          </span>
        )}
      </div>

      {/* Text panel — collapsed to zero height at rest, expands open
          beneath the image on hover. Always in the DOM for SEO. */}
      <div
        className={`grid overflow-hidden transition-[grid-template-rows,opacity] duration-500 ease-out ${
          active ? "mt-4 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="flex min-h-0 flex-col gap-3">
          {paragraphs.map((p, i) => (
            <p key={i} className="text-sm leading-relaxed text-brand-charcoal/75">
              {p}
            </p>
          ))}
          {details && (
            <div className="rounded-lg bg-brand-cream/60 p-3.5">
              <p className="text-xs font-semibold text-brand-charcoal">{detailsLabel}</p>
              <ul className="mt-2 flex flex-col gap-1.5">
                {details.map((row) => (
                  <li key={row.label} className="flex items-start gap-2 text-xs leading-relaxed text-brand-charcoal/75">
                    <span className="mt-1.5 size-1 shrink-0 rounded-full bg-brand-red" aria-hidden="true" />
                    <span>
                      <span className="font-semibold text-brand-charcoal">{row.label}:</span> {row.detail}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <Link
        href={ctaHref}
        className="group/cta relative z-10 mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-brand-gold px-5 py-2.5 text-sm font-semibold text-brand-charcoal shadow-sm transition-colors duration-150 hover:bg-brand-gold-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-gold-dark sm:w-fit"
      >
        <span>{ctaLabel}</span>
        <ArrowRight
          className="size-4 shrink-0 transition-transform duration-200 group-hover/cta:translate-x-1"
          aria-hidden="true"
        />
      </Link>
    </div>
  );
}
