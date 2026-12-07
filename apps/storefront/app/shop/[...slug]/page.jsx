// Live catalog data, never stale-cached — see app/page.jsx for rationale.
export const instant = false;

import { notFound, permanentRedirect } from "next/navigation";
import { PackageSearch, CheckCircle2, AlertCircle, Truck, RotateCcw, ShieldCheck } from "lucide-react";
import { stripInlineMarkdown } from "@big-eds/ui";
import Container from "@/components/ui/Container";
import EmptyState from "@/components/ui/EmptyState";
import ShopPageHero from "@/components/ui/ShopPageHero";
import ProductGridWithControls from "@/components/shop/ProductGridWithControls";
import Price from "@/components/ui/Price";
import StarRating from "@/components/ui/StarRating";
import InlineMarkdown from "@/components/ui/InlineMarkdown";
import ProductCard from "@/components/home/ProductCard";
import ProductImageGallery from "@/components/products/ProductImageGallery";
import ProductAttributes from "@/components/products/ProductAttributes";
import ProductPurchasePanel from "@/components/products/ProductPurchasePanel";
import FrequentlyBoughtTogether from "@/components/products/FrequentlyBoughtTogether";
import ReviewsSection from "@/components/products/ReviewsSection";
import { getCategories, getAllProducts, getProductBySlug, getProducts } from "@/lib/api/catalog";
import { normalizeProductForCard } from "@/lib/api/normalize";
import { priceWithTax } from "@/lib/api/tax";
import {
  homepageDisplayRating,
  homepageDisplayReviewCount,
  shuffleProducts,
  withDisplayRating,
} from "@/lib/dailyRotation";
import { currentDaySeed } from "@/lib/currentDaySeed";
import { topLevelCategorySlugFor, expandSlugWithChildren, effectiveSubcategorySlugFor } from "@/lib/categoryTree";
import { roomAwarePairingsFor } from "@/lib/categoryPairings";
import { ApiClientError } from "@/lib/api/client";
import { getSiteUrl } from "@/lib/siteUrl";
import { buildOrganizationNode } from "@/lib/structuredData";

// Matches the trust-badge strip pattern on the reference sites (free
// delivery / easy returns / warranty) — informational only, not a new
// fulfillment or policy capability; copy mirrors what ProductPurchasePanel
// and /shipping-delivery, /returns already state elsewhere on the site.
const TRUST_BADGES = [
  { icon: Truck, label: "Local Delivery Available", detail: "Scheduling confirmed at checkout" },
  { icon: RotateCcw, label: "Easy Returns", detail: "See our returns policy for details" },
  { icon: ShieldCheck, label: "Quality Checked", detail: "Inspected before it leaves our warehouse" },
];

// Resolves a /shop/[...slug] path against the live category list. Categories
// are a real two-level tree (Category.parentId, seeded in
// packages/database/prisma/seed.js — e.g. Living Room -> Stationary Sofas &
// Loveseats, Sectionals, Recliners, etc.): a parent slug rolls up every
// product from its sub-categories too (a product tagged only to "Stationary
// Sofas & Loveseats" still shows up on /shop/living-room), not just products
// tagged directly to the parent itself — matching the same rollup behavior as
// the /shop page's category filter (see
// components/shop/ProductGridWithControls.jsx). A leaf slug (no children)
// shows only its own directly-tagged products, same as before.
//
// Fetches every product across the category (+ children, for a parent) via
// getAllProducts (loops the API's paginated endpoint per slug), not just one
// page of it — the sidebar filters (price/material/color/in-stock) and sort
// in ProductGridWithControls need the complete set to work correctly;
// pagination happens client-side, over the filtered result.
async function resolveCategory(slug, categories) {
  const category = categories.find((c) => c.slug === slug);
  if (!category) return null;

  const children = categories.filter((c) => c.parentId === category.id);
  const slugsToFetch = [slug, ...children.map((c) => c.slug)];

  const results = await Promise.all(
    slugsToFetch.map((s) => getAllProducts({ category: s, sort: "oldest" }))
  );
  // A product tagged to BOTH the parent and one of its children (via primary
  // + secondary category tags) would otherwise appear twice once their
  // product lists are merged.
  const seenIds = new Set();
  const products = results
    .flatMap((r) => r.products)
    .filter((p) => (seenIds.has(p.id) ? false : (seenIds.add(p.id), true)));

  // Scoped down to just this parent + its own children — ProductGridWithControls
  // builds a Category filter tree from whatever `categories` it's given (see
  // buildCategoryTree in lib/categoryTree.js), so passing the full site-wide
  // list here would surface every other room's categories too. Any top-level
  // category that actually has children gets the filter; a childless one
  // (or a sub-category page itself, which has no children of its own) stays
  // an empty array, so ProductGridWithControls's Category filter section
  // just doesn't render — this makes a newly admin-created child
  // automatically grant its parent the sidebar filter too, with no matching
  // allow-list edit required.
  const categoriesForFilter = children.length > 0 ? [category, ...children] : [];

  return { category, children, products, categoriesForFilter };
}

// /shop/[...slug] serves three URL shapes with one route: a top-level
// category (1 segment), a sub-category nested under its parent (2 segments,
// e.g. /shop/living-room/stationary-sofas-loveseats), and a product (1
// segment, falling back from category resolution). Category and product
// slugs are each globally unique (Category.slug/Product.slug, both
// @unique in schema.prisma) so there's no ambiguity once category lookup has
// failed. A 1-segment request that resolves to a *sub*-category (its own
// old flat URL, e.g. /shop/stationary-sofas-loveseats) redirects to its
// nested URL rather than rendering, so old bookmarks/search results still
// land somewhere correct instead of 404ing.
async function resolveShopRoute(segments) {
  const categories = await getCategories();

  if (segments.length === 2) {
    const [parentSlug, childSlug] = segments;
    const parent = categories.find((c) => c.slug === parentSlug);
    const child = categories.find((c) => c.slug === childSlug);
    if (!parent || !child || child.parentId !== parent.id) {
      return null;
    }
    const resolved = await resolveCategory(childSlug, categories);
    return resolved ? { type: "category", slug: childSlug, ...resolved } : null;
  }

  if (segments.length === 1) {
    const [slug] = segments;
    const resolved = await resolveCategory(slug, categories);
    if (resolved) {
      if (resolved.category.parentId) {
        const parent = categories.find((c) => c.id === resolved.category.parentId);
        if (parent) {
          permanentRedirect(`/shop/${parent.slug}/${slug}`);
        }
      }
      return { type: "category", slug, ...resolved };
    }

    const product = await getProductBySlug(slug).catch((err) => {
      if (err instanceof ApiClientError && err.status === 404) return null;
      throw err;
    });
    if (product) {
      return { type: "product", slug, product };
    }
  }

  return null;
}

export async function generateMetadata({ params }) {
  const { slug: segments } = await params;
  const resolved = await resolveShopRoute(segments);
  const canonicalPath = `/shop/${segments.join("/")}`;
  if (!resolved) {
    return { title: "Not Found | Big Ed's Sofas & Beds" };
  }
  if (resolved.type === "category") {
    return {
      title: `${resolved.category.name} | Big Ed's Sofas & Beds`,
      alternates: { canonical: canonicalPath },
    };
  }
  return {
    title: `${stripInlineMarkdown(resolved.product.name)} | Big Ed's Sofas & Beds`,
    description: resolved.product.description ? stripInlineMarkdown(resolved.product.description) : null,
    alternates: { canonical: `/shop/${resolved.product.slug}` },
  };
}

// Product JSON-LD for the product detail branch of this route. Price is
// emitted as the tax-exclusive variant price (priceCents), matching how
// Product.price is defined by schema.org (the item's own price, not a
// jurisdiction-specific tax-inclusive total) — tax is applied at checkout via
// priceWithTax, same as the on-page Price component's base (pre-tax) value.
function ProductJsonLd({ product, siteUrl }) {
  const defaultVariant = product.variants.find((v) => v.isActive) ?? product.variants[0];
  const totalAvailable = defaultVariant?.availability?.totalAvailable ?? 0;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: stripInlineMarkdown(product.name),
    description: product.description ? stripInlineMarkdown(product.description) : undefined,
    sku: defaultVariant?.sku,
    image: (product.images ?? []).map((img) => (typeof img === "string" ? img : img.url)).filter(Boolean),
    url: `${siteUrl}/shop/${product.slug}`,
    offers: defaultVariant
      ? {
          "@type": "Offer",
          url: `${siteUrl}/shop/${product.slug}`,
          priceCurrency: "USD",
          price: (defaultVariant.priceCents / 100).toFixed(2),
          availability:
            totalAvailable > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          seller: buildOrganizationNode(siteUrl),
        }
      : undefined,
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

function BreadcrumbJsonLd({ items, siteUrl }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${siteUrl}${item.path}`,
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

async function CategoryPage({ category, products: rawProducts, categoriesForFilter, slug }) {
  const seed = await currentDaySeed();
  const products = shuffleProducts(rawProducts, seed, `category-${slug}`)
    .map(normalizeProductForCard)
    .map(withDisplayRating);

  return (
    <div className="pb-10">
      <ShopPageHero title={category.name} />

      <Container className="mt-8">
        <div className="mt-6">
          {products.length > 0 ? (
            <ProductGridWithControls
              products={products}
              categories={categoriesForFilter}
              hideParentCategoryCheckbox={categoriesForFilter.length > 0}
            />
          ) : (
            <EmptyState
              icon={PackageSearch}
              title="No products found in this category yet"
              description="We're still stocking this category online. Check back soon, or browse all furniture in the meantime."
              actionLabel="Shop All Furniture"
              actionHref="/shop"
            />
          )}
        </div>
      </Container>
    </div>
  );
}

async function ProductDetailPage({ product }) {
  const defaultVariant = product.variants.find((v) => v.isActive) ?? product.variants[0];
  const totalAvailable = defaultVariant?.availability?.totalAvailable ?? 0;
  const inStock = totalAvailable > 0;
  // Matches the "limited quantity available" threshold this status previously
  // appended as a suffix to the in-stock message; now its own distinct state.
  const isLimitedStock = inStock && totalAvailable <= 2;
  const plainName = stripInlineMarkdown(product.name);

  const defaultPriceCents = defaultVariant?.priceCents ?? 0;
  const defaultCompareAtCents = defaultVariant?.compareAtCents ?? null;
  const discountPercent =
    defaultCompareAtCents && defaultCompareAtCents > defaultPriceCents
      ? Math.round(((defaultCompareAtCents - defaultPriceCents) / defaultCompareAtCents) * 100)
      : 0;

  // Pool is wider than the 4 actually shown (RELATED_POOL_SIZE, not pageSize:
  // 5) and then shuffled — fetching just enough for 4 and taking them
  // in server order meant every visitor to every product in a category saw
  // the exact same 4 "also like" picks forever (always the 4
  // oldest-by-createdAt in that category, since sort: "oldest" never
  // changes). Shuffling a real pool makes this section look alive and vary
  // day to day instead of being permanently pinned to old stock.
  const RELATED_POOL_SIZE = 20;
  const related = product.category
    ? shuffleProducts(
        (await getProducts({ category: product.category.slug, pageSize: RELATED_POOL_SIZE, sort: "oldest" })).products
          .filter((p) => p.id !== product.id),
        await currentDaySeed(),
        `related-${product.id}`
      )
        .slice(0, 4)
        .map(normalizeProductForCard)
        .map(withDisplayRating)
    : [];

  // Staff-curated cross-links to other, independently-sellable products (see
  // ProductLink in packages/database/prisma/schema.prisma) — distinct from
  // `related`/"You May Also Like" above, which is auto-computed from shared
  // category and not staff-controlled. Always symmetric server-side, so this
  // never needs to be set from both products' admin pages.
  const linkedProducts = (product.linkedProducts ?? []).map(normalizeProductForCard).map(withDisplayRating);

  // "Frequently Bought Together" pairs this product with OTHER-subcategory
  // products chosen from a hand-curated, priority-ordered map (see
  // lib/categoryPairings.js) — the opposite axis from `related` above, which
  // is same-category. Walks the mapped subcategories in priority order,
  // collecting eligible (in-stock, not-this-product, not-already-picked)
  // candidates until it has FBT_MAX_PICKS, rather than picking exactly one
  // per mapped entry — a subcategory with nothing eligible is simply skipped
  // and the next one in priority order is tried, same as the "fewer than 3
  // instead of forcing unrelated recommendations" requirement this is built
  // against.
  const FBT_MAX_PICKS = 3;
  let frequentlyBoughtTogether = [];
  if (product.category) {
    const categories = await getCategories();
    const daySeed = await currentDaySeed();
    const secondarySlugs = (product.categories ?? []).map((c) => c.slug);
    // The product's primary category isn't reliably its subcategory — see
    // effectiveSubcategorySlugFor's comment — so this resolves the real
    // subcategory from either the primary or secondary tags before looking
    // up its pairing row. A product with no subcategory tagged anywhere
    // (rare, but possible) has no SUBCATEGORY_PAIRINGS entry either, so
    // mappedSlugs comes back empty and this goes straight to the top-level
    // fallback below.
    const subcategorySlug = effectiveSubcategorySlugFor(product.category, product.categories, categories);
    const mappedSlugs = subcategorySlug ? roomAwarePairingsFor(subcategorySlug, secondarySlugs) : [];

    const picked = [];
    const pickedIds = new Set([product.id]);
    for (const mappedSlug of mappedSlugs) {
      if (picked.length >= FBT_MAX_PICKS) break;
      // A mapped entry can be a specific subcategory (e.g. "occasional-tables")
      // or a top-level room slug meaning "any subcategory in that room" (e.g.
      // the Home Accessories fallback's "living-room") — expand it to every
      // slug that needs querying either way.
      const slugsToQuery = expandSlugWithChildren(mappedSlug, categories);
      const results = await Promise.all(
        slugsToQuery.map((slug) => getProducts({ category: slug, pageSize: 20, sort: "oldest" }))
      );
      const candidates = results
        .flatMap((r) => r.products)
        .filter((p) => !pickedIds.has(p.id) && (p.variants?.find((v) => v.isActive) ?? p.variants?.[0])?.availability?.totalAvailable > 0);
      if (candidates.length === 0) continue;

      const shuffled = shuffleProducts(candidates, daySeed, `fbt-${product.id}-${mappedSlug}`);
      for (const candidate of shuffled) {
        if (picked.length >= FBT_MAX_PICKS) break;
        if (pickedIds.has(candidate.id)) continue;
        picked.push(candidate);
        pickedIds.add(candidate.id);
      }
    }

    // Fallback: the mapped subcategories yielded nothing at all — try other
    // products in this product's own top-level category instead of hiding
    // the section outright. There's no real sales/popularity signal in the
    // schema (Product has no sales-count field), so "popular" here is the
    // same stable daily rotation the "You May Also Like" section above uses,
    // not an actual best-seller ranking.
    if (picked.length === 0) {
      const topLevelSlug = topLevelCategorySlugFor(product.category, categories);
      const fallbackSlugs = expandSlugWithChildren(topLevelSlug, categories);
      const results = await Promise.all(
        fallbackSlugs.map((slug) => getProducts({ category: slug, pageSize: 20, sort: "oldest" }))
      );
      const candidates = results
        .flatMap((r) => r.products)
        .filter((p) => !pickedIds.has(p.id) && (p.variants?.find((v) => v.isActive) ?? p.variants?.[0])?.availability?.totalAvailable > 0);
      const shuffled = shuffleProducts(candidates, daySeed, `fbt-fallback-${product.id}`);
      for (const candidate of shuffled) {
        if (picked.length >= FBT_MAX_PICKS) break;
        if (pickedIds.has(candidate.id)) continue;
        picked.push(candidate);
        pickedIds.add(candidate.id);
      }
    }

    if (picked.length > 0) {
      frequentlyBoughtTogether = [product, ...picked].map(normalizeProductForCard).map(withDisplayRating);
    }
  }

  const displayRating = homepageDisplayRating(product.id);
  const displayReviewCount = homepageDisplayReviewCount(product.id);

  return (
    <div className="pb-10">
      <Container className="grid grid-cols-1 gap-10 pt-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-start lg:gap-14">
        <ProductImageGallery
          images={product.images}
          videos={product.videos}
          name={plainName}
          inStock={inStock}
          discountPercent={discountPercent}
        />

        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2.5">
            <h1 className="font-display text-2xl leading-tight font-bold text-brand-charcoal sm:text-3xl">
              <InlineMarkdown text={product.name} />
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <StarRating rating={displayRating} reviewCount={displayReviewCount} showValue />
              <span className="text-xs font-medium uppercase tracking-wide text-brand-charcoal/40">
                Product ID: {defaultVariant?.sku}
              </span>
            </div>
          </div>

          {/* "Buy box": the price + stock/warranty state grouped into one
              bordered panel, mirroring the boxed price/availability card
              reference storefronts use to anchor the purchase decision,
              instead of those signals being loose rows down the page. */}
          <div className="flex flex-col gap-4 rounded-2xl border border-brand-charcoal/10 bg-white p-5 shadow-sm">
            <Price
              price={defaultVariant ? priceWithTax(defaultVariant.priceCents, defaultVariant.taxRatePercent) : 0}
              compareAtPrice={
                defaultVariant?.compareAtCents
                  ? priceWithTax(defaultVariant.compareAtCents, defaultVariant.taxRatePercent)
                  : null
              }
              size="lg"
              showDiscount
            />

            <div className="flex flex-wrap items-stretch gap-2">
              <div
                className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold ${
                  isLimitedStock
                    ? "border-brand-gold-dark/30 bg-brand-gold/10 text-brand-gold-dark"
                    : inStock
                      ? "border-green-600/20 bg-green-600/5 text-green-800"
                      : "border-brand-red/20 bg-brand-red/5 text-brand-red-dark"
                }`}
              >
                {inStock ? (
                  <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                )}
                <span>{isLimitedStock ? "Limited Stock" : inStock ? "In Stock" : "Out of Stock"}</span>
              </div>

              {/* Staff-ticked on the admin form's Warranty tab (Product.isWarrantied). */}
              {product.isWarrantied && (
                <div className="flex items-center gap-2 rounded-full border border-green-600/20 bg-green-600/5 px-3.5 py-1.5 text-sm font-semibold text-green-800">
                  <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
                  <span>Warrantied</span>
                </div>
              )}
            </div>

            <ProductAttributes product={product} />

            <ProductPurchasePanel product={product} />
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-brand-charcoal/10 bg-brand-cream/60 p-5 sm:grid-cols-3">
            {TRUST_BADGES.map(({ icon: Icon, label, detail }) => (
              <div key={label} className="flex items-start gap-2.5">
                <Icon className="mt-0.5 size-5 shrink-0 text-brand-red-dark" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-brand-charcoal">{label}</p>
                  <p className="text-xs text-brand-charcoal/60">{detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Container>

      {/* Description + "Available As" share one row. Any product with linked
          products gets a 50/50 split on desktop (stacked on mobile), whether
          or not it has a description — with no description, "Available As"
          stays in the right half so it sits in the same place on every
          product. A product with no linked products keeps the description
          full width, as it always did. */}
      {(product.description || linkedProducts.length > 0) && (
        <Container
          className={`mt-12 border-t border-brand-charcoal/10 pt-10 sm:mt-14 sm:pt-12 ${
            linkedProducts.length > 0 ? "grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-14" : ""
          }`}
        >
          {product.description && (
            <div>
              <h2 className="font-display text-xl font-semibold text-brand-charcoal sm:text-2xl">Description</h2>
              <p className="mt-3 max-w-3xl whitespace-pre-line text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
                <InlineMarkdown text={product.description} />
              </p>
            </div>
          )}

          {linkedProducts.length > 0 && (
            <div className="lg:col-start-2">
              <h2 className="font-display text-xl font-semibold text-brand-charcoal sm:text-2xl">Available As</h2>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {linkedProducts.map((item) => (
                  <ProductCard key={item.id} product={item} />
                ))}
              </div>
            </div>
          )}
        </Container>
      )}

      <Container className="mt-12 border-t border-brand-charcoal/10 pt-10 sm:mt-14 sm:pt-12">
        <ReviewsSection productSlug={product.slug} reviews={product.reviews ?? []} />
      </Container>

      {frequentlyBoughtTogether.length > 1 && (
        <Container className="mt-12 border-t border-brand-charcoal/10 pt-10 sm:mt-14 sm:pt-12">
          <h2 className="font-display text-xl font-semibold text-brand-charcoal sm:text-2xl">
            Frequently Bought Together
          </h2>
          <div className="mt-5">
            <FrequentlyBoughtTogether items={frequentlyBoughtTogether} />
          </div>
        </Container>
      )}

      {/* The API only returns warrantyNote while isWarrantied is true. */}
      {product.isWarrantied && product.warrantyNote && (
        <Container className="mt-12 border-t border-brand-charcoal/10 pt-10 sm:mt-14 sm:pt-12">
          <h2 className="font-display text-xl font-semibold text-brand-charcoal sm:text-2xl">Warranty Details</h2>
          <p className="mt-3 max-w-3xl whitespace-pre-line text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            <InlineMarkdown text={product.warrantyNote} />
          </p>
        </Container>
      )}

      {related.length > 0 && (
        <Container className="mt-12 border-t border-brand-charcoal/10 pt-10 sm:mt-16 sm:pt-12">
          <h2 className="font-display text-xl font-semibold text-brand-charcoal sm:text-2xl">
            You May Also Like
          </h2>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </Container>
      )}
    </div>
  );
}

export default async function ShopRoutePage({ params }) {
  const { slug: segments } = await params;
  const resolved = await resolveShopRoute(segments);

  if (!resolved) {
    notFound();
  }

  const siteUrl = getSiteUrl();

  if (resolved.type === "category") {
    // segments is already the correct breadcrumb path (parent then child for
    // a nested sub-category URL — see resolveShopRoute) without needing an
    // extra categories fetch just to look up a parent's display name.
    const breadcrumbItems = [
      { name: "Shop", path: "/shop" },
      ...segments.map((seg, i) => ({
        name: i === segments.length - 1 ? resolved.category.name : seg,
        path: `/shop/${segments.slice(0, i + 1).join("/")}`,
      })),
    ];
    return (
      <>
        <BreadcrumbJsonLd items={breadcrumbItems} siteUrl={siteUrl} />
        <CategoryPage
          category={resolved.category}
          products={resolved.products}
          categoriesForFilter={resolved.categoriesForFilter}
          slug={resolved.slug}
        />
      </>
    );
  }

  const productBreadcrumbItems = [
    { name: "Shop", path: "/shop" },
    ...(resolved.product.category
      ? [{ name: resolved.product.category.name, path: `/shop/${resolved.product.category.slug}` }]
      : []),
    { name: stripInlineMarkdown(resolved.product.name), path: `/shop/${resolved.product.slug}` },
  ];

  return (
    <>
      <ProductJsonLd product={resolved.product} siteUrl={siteUrl} />
      <BreadcrumbJsonLd items={productBreadcrumbItems} siteUrl={siteUrl} />
      <ProductDetailPage product={resolved.product} />
    </>
  );
}
