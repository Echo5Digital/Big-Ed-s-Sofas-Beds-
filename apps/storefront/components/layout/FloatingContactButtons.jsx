"use client";

import { useEffect, useRef, useState } from "react";
import { Headset, Phone, X } from "lucide-react";
import { siteConfig } from "@/lib/mock-data/site-config";

// WhatsApp has no icon in lucide-react (a generic/non-brand icon set) — this
// is the widely-used generic speech-bubble-and-phone glyph for the WhatsApp
// brand, not a copy of any proprietary asset file.
function WhatsAppIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12.04 2c-5.52 0-10 4.48-10 10 0 1.77.46 3.45 1.28 4.95L2 22l5.2-1.36A9.96 9.96 0 0 0 12.04 22c5.52 0 10-4.48 10-10s-4.48-10-10-10Zm0 18.2a8.2 8.2 0 0 1-4.18-1.14l-.3-.18-3.09.81.83-3.01-.2-.31a8.19 8.19 0 1 1 6.94 3.83Zm4.49-6.13c-.25-.12-1.46-.72-1.68-.8-.23-.08-.39-.12-.56.12-.17.25-.64.8-.78.96-.14.17-.29.19-.53.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.35-.77-1.85-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.86.84-.86 2.05s.88 2.37 1 2.54c.12.17 1.74 2.66 4.22 3.73.59.25 1.05.4 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.46-.6 1.67-1.18.2-.58.2-1.08.14-1.18-.06-.1-.23-.16-.48-.28Z" />
    </svg>
  );
}

// Fixed "Contact Us" button that expands into Call + WhatsApp, desktop/tablet only (sm and up) — replaces
// the plain phone number/link that used to live in the top AnnouncementBar
// strip (now gone from there entirely, see that component). Mounted once in
// app/layout.js so it appears on every page.
//
// Hidden below sm: a fixed bar here would sit on top of (or compete for the
// same bottom-of-screen real estate as) the product detail page's own fixed
// sticky "Add to Cart" bar (ProductPurchasePanel.jsx, bottom-0, also
// mobile-only) and the site's other mobile-only fixed UI. Call/WhatsApp are
// still reachable on mobile via the header's Account/contact links and the
// footer.
export default function FloatingContactButtons() {
  // Once the footer scrolls into view, these switch from fixed (pinned to
  // the viewport) to absolute, positioned against the shared `relative`
  // wrapper in app/layout.js that this component and SiteFooter are both
  // direct children of — top-0 -translate-y-full then docks them just
  // above the footer's top edge instead of floating on top of it.
  const [dockedAtFooter, setDockedAtFooter] = useState(false);
  // Call / WhatsApp stay tucked behind a single "Contact Us" button until it
  // is clicked.
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    const footer = document.getElementById("site-footer");
    if (!footer) return;
    const observer = new IntersectionObserver(([entry]) => setDockedAtFooter(entry.isIntersecting));
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  const positionClass = dockedAtFooter ? "absolute top-0 -translate-y-full" : "fixed bottom-4";

  return (
    <div
      ref={wrapperRef}
      // Anchored with right-0 (not inset-x-0) so the box shrinks to its
      // content and never blocks clicks/scroll on the page underneath.
      className={`right-0 z-40 hidden flex-col items-end gap-3 px-6 sm:flex lg:px-10 ${positionClass}`}
    >
      {/* Options stay mounted so they can animate in/out (staggered slide-up);
          `invisible` keeps them out of the tab order while closed. */}
      <div
        id="contact-options"
        className={`flex flex-col items-end gap-3 ${open ? "" : "-mb-3 max-h-0 overflow-hidden"}`}
      >
        {[
          {
            key: "whatsapp",
            href: siteConfig.whatsappHref,
            external: true,
            label: "WhatsApp",
            sub: "Chat with us",
            aria: "Chat with us on WhatsApp",
            badge: "bg-[#25D366]",
            ring: "hover:border-[#25D366]",
            icon: <WhatsAppIcon className="size-5" />,
            delay: 0,
          },
          {
            key: "call",
            href: siteConfig.phoneHref,
            label: "Call Us",
            sub: siteConfig.phone,
            aria: `Call us at ${siteConfig.phone}`,
            badge: "bg-brand-red",
            ring: "hover:border-brand-red",
            icon: <Phone className="size-5" aria-hidden="true" />,
            delay: 70,
          },
        ].map((o) => (
          <a
            key={o.key}
            href={o.href}
            {...(o.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            aria-label={o.aria}
            tabIndex={open ? 0 : -1}
            style={{ transitionDelay: open ? `${o.delay}ms` : "0ms" }}
            className={`group flex items-center gap-3 rounded-full border-2 border-transparent bg-white py-2 pl-2 pr-6 shadow-xl ring-1 ring-black/5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-2xl ${o.ring} ${
              open ? "visible translate-y-0 scale-100 opacity-100" : "invisible translate-y-4 scale-90 opacity-0"
            }`}
          >
            <span
              className={`flex size-10 items-center justify-center rounded-full text-white transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110 ${o.badge}`}
            >
              {o.icon}
            </span>
            <span className="flex flex-col text-left leading-tight">
              <span className="text-sm font-bold text-neutral-900">{o.label}</span>
              <span className="text-xs text-neutral-500">{o.sub}</span>
            </span>
          </a>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="contact-options"
        className="group relative flex h-14 items-center gap-3 rounded-full bg-gradient-to-r from-brand-red to-brand-red-dark py-2 pl-2 pr-6 text-base font-bold tracking-wide text-white shadow-xl transition-all duration-300 hover:scale-105 hover:shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red-dark"
      >
        {/* soft pulsing halo while closed, to draw the eye */}
        {!open && (
          <span aria-hidden="true" className="absolute inset-0 -z-10 animate-ping rounded-full bg-brand-red/40 [animation-duration:2.5s]" />
        )}
        <span className="relative flex size-10 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm">
          <Headset
            className={`absolute size-5 transition-all duration-300 ${open ? "rotate-90 scale-0 opacity-0" : "rotate-0 scale-100 opacity-100"}`}
            aria-hidden="true"
          />
          <X
            className={`absolute size-5 transition-all duration-300 ${open ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-0 opacity-0"}`}
            aria-hidden="true"
          />
        </span>
        Contact Us
      </button>
    </div>
  );
}
