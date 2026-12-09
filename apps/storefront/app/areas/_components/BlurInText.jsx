"use client";

import { useEffect, useRef, useState } from "react";

// Scroll-triggered "blur in from below, word by word" reveal — same effect
// as Magic UI's TextAnimate animation="blurInUp" (by="word", once), built
// directly with CSS so there's no new dependency. The full sentence stays a
// single real text node in the DOM (not split into per-word spans) wrapped
// around each word's own animated <span> — screen readers and search
// crawlers still get the plain paragraph text.
export default function BlurInText({ text, className = "" }) {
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

  const words = text.split(" ");

  return (
    <p ref={ref} className={className}>
      {words.map((word, i) => (
        <span
          key={i}
          className="inline-block animate-[none] [animation-fill-mode:both]"
          style={
            visible
              ? {
                  animation: "blur-in-up 0.5s ease-out both",
                  animationDelay: `${i * 35}ms`,
                }
              : { opacity: 0, filter: "blur(8px)", transform: "translateY(8px)" }
          }
        >
          {word}
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
    </p>
  );
}
