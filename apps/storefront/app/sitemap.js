import { getSiteUrl } from "@/lib/siteUrl";
import { getCategories, getAllProducts } from "@/lib/api/catalog";
import { blogPosts } from "@/lib/mock-data/blog";

const STATIC_ROUTES = [
  { path: "/", changeFrequency: "daily", priority: 1 },
  { path: "/shop", changeFrequency: "daily", priority: 0.9 },
  { path: "/shop/room-packages", changeFrequency: "weekly", priority: 0.7 },
  { path: "/shop/room-packages/3-room", changeFrequency: "weekly", priority: 0.6 },
  { path: "/shop/room-packages/5-room", changeFrequency: "weekly", priority: 0.6 },
  { path: "/shop/pluto-deluxe-whole-home-edition", changeFrequency: "weekly", priority: 0.6 },
  { path: "/shop/lotus-navy-3-room-package", changeFrequency: "weekly", priority: 0.6 },
  { path: "/shop/ivory-cream-boucle-hot-deals-package", changeFrequency: "weekly", priority: 0.6 },
  { path: "/shop/complete-home-package", changeFrequency: "weekly", priority: 0.6 },
  { path: "/shop/signature-living-package", changeFrequency: "weekly", priority: 0.6 },
  { path: "/shop/ultimate-home-collection", changeFrequency: "weekly", priority: 0.6 },
  { path: "/deals", changeFrequency: "daily", priority: 0.8 },
  { path: "/grand-opening-sale", changeFrequency: "daily", priority: 0.8 },
  { path: "/financing", changeFrequency: "monthly", priority: 0.5 },
  { path: "/about", changeFrequency: "monthly", priority: 0.5 },
  { path: "/contact", changeFrequency: "monthly", priority: 0.5 },
  { path: "/careers", changeFrequency: "monthly", priority: 0.3 },
  { path: "/areas/cypress", changeFrequency: "monthly", priority: 0.5 },
  { path: "/areas/tomball", changeFrequency: "monthly", priority: 0.5 },
  { path: "/blog", changeFrequency: "weekly", priority: 0.6 },
  { path: "/privacy-policy", changeFrequency: "yearly", priority: 0.2 },
  { path: "/terms-of-service", changeFrequency: "yearly", priority: 0.2 },
  { path: "/shipping-delivery", changeFrequency: "yearly", priority: 0.2 },
  { path: "/returns", changeFrequency: "yearly", priority: 0.2 },
];

// Account/cart/checkout are deliberately excluded — they're per-user pages
// with nothing for a search engine to index, and robots.js already
// disallows crawling them.
export default async function sitemap() {
  const siteUrl = getSiteUrl();
  const [categories, { products }] = await Promise.all([
    getCategories(),
    // getAllProducts pages through the whole catalog; a single 100-item
    // request left most products out of the sitemap.
    getAllProducts(),
  ]);

  const staticEntries = STATIC_ROUTES.map((route) => ({
    url: `${siteUrl}${route.path}`,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const categoryEntries = categories.map((category) => {
    const parent = category.parentId ? categoriesById.get(category.parentId) : null;
    const path = parent ? `${parent.slug}/${category.slug}` : category.slug;
    return {
      url: `${siteUrl}/shop/${path}`,
      changeFrequency: "weekly",
      priority: 0.7,
    };
  });

  const productEntries = products.map((product) => ({
    url: `${siteUrl}/shop/${product.slug}`,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  const blogEntries = blogPosts.map((post) => ({
    url: `${siteUrl}/blog/${post.slug}`,
    changeFrequency: "monthly",
    priority: 0.4,
  }));

  return [...staticEntries, ...categoryEntries, ...productEntries, ...blogEntries];
}
