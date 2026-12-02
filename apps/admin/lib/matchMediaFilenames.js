// Matches a batch of image/video filenames against the catalog for the
// Products "Bulk Images" step: SKU first (exact or the filename starting
// with the SKU, e.g. "ABC-123-2.jpg" for a second photo of SKU "ABC-123"),
// falling back to a normalized product-name match only when no SKU matched —
// SKUs are the more precise, collision-resistant identifier, so they always
// win when both could apply.
function normalize(value) {
  return value
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, "") // strip file extension
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Builds a lookup from GET /catalog/admin/products/media-lookup's
// `{ id, name, variants: [{ id, sku }] }[]` shape — done once per batch, not
// per file, since the catalog can be hundreds of products.
function buildMediaLookupIndex(products) {
  const bySku = new Map();
  const byNormalizedName = new Map();
  for (const product of products) {
    const normalizedName = normalize(product.name);
    if (normalizedName && !byNormalizedName.has(normalizedName)) {
      byNormalizedName.set(normalizedName, product);
    }
    for (const variant of product.variants) {
      bySku.set(variant.sku.toLowerCase(), { product, variant });
    }
  }
  return { bySku, byNormalizedName };
}

// Returns one match descriptor per file: { file, sku, productName, method }
// on a match ("sku" | "name"), or { file, sku: null } when nothing matched —
// the caller groups matched files by sku and leaves the rest for manual
// assignment.
function matchFilesToProducts(files, index) {
  return files.map((file) => {
    const base = file.name.replace(/\.[a-z0-9]+$/i, "");

    // Exact SKU match first, then "filename starts with SKU-" for
    // multi-photo naming like "ABC-123-front.jpg" / "ABC-123 (2).jpg".
    const exact = index.bySku.get(base.toLowerCase());
    if (exact) {
      return { file, sku: exact.variant.sku, productName: exact.product.name, method: "sku" };
    }
    const prefixMatch = [...index.bySku.entries()].find(
      ([sku]) => base.toLowerCase().startsWith(sku) && /^[\s_-]/.test(base.slice(sku.length) || " ")
    );
    if (prefixMatch) {
      const [, match] = prefixMatch;
      return { file, sku: match.variant.sku, productName: match.product.name, method: "sku" };
    }

    const normalizedBase = normalize(file.name);
    const nameMatch = index.byNormalizedName.get(normalizedBase);
    if (nameMatch) {
      const sku = nameMatch.variants[0]?.sku ?? null;
      if (sku) return { file, sku, productName: nameMatch.name, method: "name" };
    }

    return { file, sku: null, productName: null, method: null };
  });
}

export { buildMediaLookupIndex, matchFilesToProducts };
