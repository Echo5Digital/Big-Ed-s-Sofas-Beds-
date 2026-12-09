"use client";

import { useEffect, useRef, useState } from "react";

// Plain heading styled the same as every other section heading on this page
// (text-brand-charcoal, font-serif-heading) — no gradient/color treatment —
// but with a scroll-triggered fade+rise entrance, same technique as the
// account-view-in animation (globals.css) used elsewhere in the app, so it
// enters the same way this page's other content already does.
export default function GradientRevealHeading({ as: Tag = "h2", id, className = "", children }) {
  const [visible, setVisible] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.4 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      id={id}
      className={`text-brand-charcoal transition-[opacity,transform] duration-700 ease-out ${
        visible ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
      } ${className}`}
    >
      {children}
    </Tag>
  );
}
