import Link from "next/link";
import { ArrowRight } from "lucide-react";
import ProductCard from "@/components/home/ProductCard";
import { getProducts } from "@/lib/api/catalog";
import { normalizeProductForCard } from "@/lib/api/normalize";
import { shuffleProducts, withDisplayRating } from "@/lib/dailyRotation";
import { currentDaySeed } from "@/lib/currentDaySeed";

const ROOM_POOL_SIZE = 20;
const ROOM_DISPLAY_COUNT = 4;

// One "View more on {Room}" rail for a package detail page — a handful of
// real products from that room category, same card used on /shop. Seeded
// shuffle (not a fixed `sort: "oldest"` slice) so the four shown aren't
// pinned to the same oldest-created products on every visit, matching the
// rotation already used for the PDP's "You May Also Like" rail.
export default async function PackageRoomRail({ categorySlug, roomLabel, viewMoreHref, seedSalt }) {
  const { products } = await getProducts({ category: categorySlug, pageSize: ROOM_POOL_SIZE, sort: "oldest" });
  if (products.length === 0) return null;

  const daySeed = await currentDaySeed();
  const items = shuffleProducts(products, daySeed, seedSalt)
    .slice(0, ROOM_DISPLAY_COUNT)
    .map(normalizeProductForCard)
    .map(withDisplayRating);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h3 className="font-display text-lg font-semibold text-brand-charcoal sm:text-xl">{roomLabel}</h3>
        <Link
          href={viewMoreHref}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-red hover:text-brand-red-dark hover:underline"
        >
          View more on {roomLabel}
          <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </Link>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {items.map((item) => (
          <ProductCard key={item.id} product={item} />
        ))}
      </div>
    </div>
  );
}
