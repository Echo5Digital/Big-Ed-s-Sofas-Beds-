// Live catalog data, never stale-cached — see app/page.jsx for rationale.
export const instant = false;

import { Tag } from "lucide-react";
import Container from "@/components/ui/Container";
import EmptyState from "@/components/ui/EmptyState";
import DealsPageHero from "@/components/ui/DealsPageHero";
import ProductCard from "@/components/home/ProductCard";
import { getProducts } from "@/lib/api/catalog";
import { normalizeProductForCard } from "@/lib/api/normalize";
import { shuffleProducts } from "@/lib/dailyRotation";
import { currentDaySeed } from "@/lib/currentDaySeed";

export const metadata = {
  title: "Deals | Big Ed's Sofas & Beds",
  description: "Shop the best current markdowns on sofas, mattresses, bedroom sets and dining sets at Big Ed's Sofas & Beds.",
  alternates: { canonical: "/deals" },
};

export default async function DealsPage() {
  const [{ products: rawProducts }, seed] = await Promise.all([
    getProducts({ pageSize: 100, sort: "oldest", deals: true }),
    currentDaySeed(),
  ]);
  const deals = shuffleProducts(rawProducts, seed, "deals").map(normalizeProductForCard);

  return (
    <div className="pb-10">
      <DealsPageHero
        title="Unbearably Good Deals"
        subtitle="Real markdowns on in-stock furniture — no gimmicks, just big savings while supplies last."
      />

      <Container className="mt-8">
        <div className="mt-6">
          {deals.length > 0 ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {deals.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Tag}
              title="No active deals right now"
              description="Check back soon — new markdowns are added regularly. In the meantime, browse our full catalog."
              actionLabel="Shop All Furniture"
              actionHref="/shop"
            />
          )}
        </div>
      </Container>
    </div>
  );
}
