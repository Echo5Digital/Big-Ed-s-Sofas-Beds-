"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import NewsletterModal from "@/components/layout/NewsletterModal";

export default function NewsletterButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-gold px-4 py-3.5 text-sm font-bold text-brand-charcoal hover:bg-brand-gold-dark sm:justify-start sm:rounded-lg sm:bg-white/10 sm:px-3 sm:py-2.5 sm:text-xs sm:font-semibold sm:text-white sm:hover:bg-white/15"
      >
        <Mail className="size-4 shrink-0 text-brand-charcoal sm:text-brand-gold" aria-hidden="true" />
        <span className="text-balance sm:text-wrap">Join Our Email List for Exclusive Deals</span>
      </button>
      <NewsletterModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
