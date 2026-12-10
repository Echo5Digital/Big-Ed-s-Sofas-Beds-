"use client";

import { useState } from "react";
import { ShoppingCart, Check } from "lucide-react";

// These packages have no backing Product/Variant row (see
// PackageProductDetail.jsx), so there's no real variantId to add to the real
// cart/checkout flow. Per explicit product decision, this button is visual
// only: it shows an "Added" confirmation state and does not touch
// DemoCartProvider, /cart, or checkout.
export default function PackageAddToCartButton() {
  const [added, setAdded] = useState(false);

  function handleClick() {
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="flex items-center justify-center gap-2 rounded-full bg-brand-red px-6 py-3.5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-brand-red-dark hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red-dark"
    >
      {added ? (
        <>
          <Check className="size-5 shrink-0" aria-hidden="true" />
          Added to Cart
        </>
      ) : (
        <>
          <ShoppingCart className="size-5 shrink-0" aria-hidden="true" />
          Add to Cart
        </>
      )}
    </button>
  );
}
