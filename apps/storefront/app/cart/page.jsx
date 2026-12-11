"use client";

import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, Trash2, ShoppingBag, ArrowRight, Check } from "lucide-react";
import Container from "@/components/ui/Container";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";
import { useDemoCart } from "@/components/layout/DemoCartProvider";
import { formatCurrency } from "@/utils/formatCurrency";
import Price from "@/components/ui/Price";

export default function CartPage() {
  const { cartItems, cartSubtotal, updateQuantity, removeFromCart } = useDemoCart();

  const itemCount = cartItems.reduce((total, item) => total + item.quantity, 0);
  const totalSavings = cartItems.reduce((total, item) => {
    if (!item.compareAtPrice || item.compareAtPrice <= item.price) return total;
    return total + (item.compareAtPrice - item.price) * item.quantity;
  }, 0);

  return (
    <div className="bg-brand-cream/40 pb-10">
      <Container className="mt-8">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-2xl font-bold text-brand-charcoal sm:text-3xl">Your Cart</h1>
          {cartItems.length > 0 && (
            <span className="text-sm font-medium text-brand-charcoal/50">
              ({itemCount} {itemCount === 1 ? "item" : "items"})
            </span>
          )}
        </div>

        {cartItems.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              icon={ShoppingBag}
              title="Your cart is empty"
              description="Looks like you haven't added anything yet. Start browsing to find your next favorite piece."
              actionLabel="Shop Furniture"
              actionHref="/shop"
            />
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3 lg:items-start lg:gap-8">
            {totalSavings > 0 && (
              <div className="flex items-start gap-3 rounded-2xl border border-brand-gold/40 bg-brand-gold/10 p-4 lg:col-span-2">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-gold text-brand-charcoal">
                  <Check className="size-3" aria-hidden="true" />
                </span>
                <p className="text-sm text-brand-charcoal">
                  You&rsquo;re saving{" "}
                  <span className="font-bold">{formatCurrency(totalSavings)}</span> on this order!
                </p>
              </div>
            )}

            <div className="flex flex-col gap-4 lg:col-span-2">
              {cartItems.map((item) => (
                <div
                  key={item.variantId}
                  className="flex gap-4 rounded-2xl border border-brand-charcoal/10 bg-white p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5"
                >
                  <Link
                    href={`/shop/${item.slug}`}
                    className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-brand-cream sm:size-28"
                  >
                    {item.image && (
                      <Image src={item.image} alt={item.name} fill sizes="112px" className="object-cover" />
                    )}
                  </Link>

                  <div className="flex flex-1 flex-col gap-2">
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={`/shop/${item.slug}`}
                        className="text-sm font-semibold text-brand-charcoal hover:text-brand-red-dark sm:text-base"
                      >
                        {item.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.variantId)}
                        aria-label={`Remove ${item.name} from cart`}
                        className="flex size-9 shrink-0 items-center justify-center rounded-full text-brand-charcoal/40 hover:bg-brand-red/5 hover:text-brand-red-dark focus-visible:outline-2 focus-visible:outline-brand-red"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>

                    <Price price={item.price} compareAtPrice={item.compareAtPrice} size="sm" showDiscount />

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="inline-flex items-center rounded-full border border-brand-charcoal/15 bg-brand-cream/60">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="flex size-9 items-center justify-center rounded-full text-brand-charcoal hover:bg-white"
                        >
                          <Minus className="size-3.5" aria-hidden="true" />
                        </button>
                        <span className="w-8 text-center text-sm font-semibold text-brand-charcoal">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="flex size-9 items-center justify-center rounded-full text-brand-charcoal hover:bg-white"
                        >
                          <Plus className="size-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-brand-charcoal sm:text-base">
                        {formatCurrency(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="h-fit rounded-2xl border border-brand-charcoal/10 bg-white p-5 shadow-sm lg:sticky lg:top-24 lg:p-6">
              <h2 className="font-display text-lg font-semibold text-brand-charcoal">Order Summary</h2>
              <div className="mt-4 flex flex-col gap-2.5 border-b border-brand-charcoal/10 pb-4 text-sm">
                <div className="flex items-center justify-between text-brand-charcoal/70">
                  <span>Subtotal (tax included)</span>
                  <span className="font-semibold text-brand-charcoal">{formatCurrency(cartSubtotal)}</span>
                </div>
                {totalSavings > 0 && (
                  <div className="flex items-center justify-between text-green-700">
                    <span>Instant Savings</span>
                    <span className="font-semibold">-{formatCurrency(totalSavings)}</span>
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between pt-4">
                <span className="text-base font-bold text-brand-charcoal">Estimated Total</span>
                <span className="text-xl font-bold text-brand-charcoal">{formatCurrency(cartSubtotal)}</span>
              </div>
              <p className="mt-1 text-xs text-brand-charcoal/50">
                Delivery fees and pickup scheduling are calculated at checkout.
              </p>
              <Button href="/checkout" variant="primary" size="lg" icon={ArrowRight} className="mt-5 w-full">
                Proceed to Checkout
              </Button>
              <Link
                href="/shop"
                className="mt-3 block text-center text-sm font-semibold text-brand-red-dark hover:underline"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        )}
      </Container>
    </div>
  );
}
