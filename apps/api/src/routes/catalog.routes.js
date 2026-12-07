const express = require("express");
const multer = require("multer");
const { prisma } = require("@big-eds/database");
const {
  productCreateSchema,
  productUpdateSchema,
  categoryCreateSchema,
  reviewCreateSchema,
  bulkImportRowSchema,
  bulkImportCommitRowSchema,
  bulkImportRequestShapeSchema,
  bulkAttachMediaSchema,
} = require("@big-eds/validation");
const { asyncHandler } = require("../middleware/asyncHandler");
const { validateBody } = require("../middleware/validate");
const { requireAuth, requirePermission } = require("../middleware/auth");
const { ApiError, NotFoundError, ValidationError, ConflictError } = require("../lib/errors");
const cloudinary = require("../lib/cloudinary");
const inventoryService = require("../services/inventory.service");
const { escapeLikeWildcards } = require("../lib/searchText");

const router = express.Router();

// Admin-uploaded product images are stored in Cloudinary (not local disk —
// local disk is ephemeral on most production hosts and is wiped on redeploy).
// Multer here only buffers the multipart upload in memory before it's
// streamed on to Cloudinary; nothing is written to the local filesystem.
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      return cb(new ValidationError({ file: "Only JPEG, PNG, WebP, or GIF images are allowed" }));
    }
    cb(null, true);
  },
});

function uploadBufferToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "products", resource_type: "image" },
      (err, result) => (err ? reject(err) : resolve(result))
    );
    stream.end(buffer);
  });
}

// Same memory-buffer-then-stream-to-Cloudinary approach as images, but a
// separate multer instance: a much larger size limit (product demo clips
// run tens of MB, nowhere near an 8MB image cap) and a video mimetype
// allowlist, so an oversized/wrong-type video can't slip through the image
// uploader's limits or vice versa.
const ALLOWED_VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);

const uploadVideo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_VIDEO_TYPES.has(file.mimetype)) {
      return cb(new ValidationError({ file: "Only MP4, WebM, or MOV videos are allowed" }));
    }
    cb(null, true);
  },
});

// resource_type: "video" is required here — Cloudinary doesn't auto-detect
// video vs image from the buffer, and uploading a video through the image
// uploader's upload_stream (resource_type: "image") fails outright.
function uploadVideoBufferToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "products/videos", resource_type: "video" },
      (err, result) => (err ? reject(err) : resolve(result))
    );
    stream.end(buffer);
  });
}

// Links are maintained as a fully-connected group (clique), not just pairwise
// edges back to whichever product was being edited: if E submits
// linkedProductIds [A, B, C, D], then A, B, C, and D must all end up linked
// to each other too, not only back to E. Submitting a product that already
// belongs to ITS OWN existing group (e.g. A was already linked to X) merges
// that group in as well, so the end state is always one single clique
// containing every product transitively reachable from the edit — there is
// no modeled "group id", just the invariant that every product's `linkedTo`
// always equals its whole clique minus itself.
//
// Removal means leaving the group entirely (confirmed product behavior): if
// B is dropped from this submission, B is unlinked from EVERY other member of
// the group it was just in, not just from the product being edited — a
// partial edge removal would leave a clique that isn't actually a clique
// anymore.
//
// `tx` may be the plain `prisma` client or a `$transaction` callback's `tx` —
// both expose the same `productLink` delegate.
async function syncProductLinksAsGroup(tx, productId, submittedLinkIds) {
  const dedupedSubmittedIds = [...new Set(submittedLinkIds)].filter((id) => id !== productId);

  const existingLinks = await tx.productLink.findMany({
    where: { productId },
    select: { linkedProductId: true },
  });
  const oldGroup = new Set([productId, ...existingLinks.map((l) => l.linkedProductId)]);

  // Any existing member of this product's group that wasn't resubmitted is
  // being dropped from the group entirely. Computed up front, before merging
  // in submitted members' own existing links below — those links still
  // include stale edges to exactly these about-to-be-dropped members (they
  // haven't been deleted yet), so without this exclusion a dropped member
  // would get pulled straight back into newGroup via its old clique-mate's
  // `theirLinks` row.
  const droppedMembers = new Set([...oldGroup].filter((id) => id !== productId && !dedupedSubmittedIds.includes(id)));

  // Start the new group from this product plus whatever was just submitted,
  // then pull in each submitted product's OWN existing group (minus anyone
  // being dropped, per above) so two previously-separate cliques correctly
  // merge into one instead of the newly-added member staying only
  // half-linked.
  const newGroup = new Set([productId, ...dedupedSubmittedIds]);
  if (dedupedSubmittedIds.length > 0) {
    const theirLinks = await tx.productLink.findMany({
      where: { productId: { in: dedupedSubmittedIds } },
      select: { productId: true, linkedProductId: true },
    });
    for (const link of theirLinks) {
      if (!droppedMembers.has(link.productId)) newGroup.add(link.productId);
      if (!droppedMembers.has(link.linkedProductId)) newGroup.add(link.linkedProductId);
    }
  }

  const leavingMembers = [...oldGroup].filter((id) => !newGroup.has(id));

  // Anyone leaving the group is unlinked from every other member of the
  // group they were just part of (oldGroup ∪ newGroup, so this also covers
  // links to members only present in the merged-in group), not just from
  // `productId`.
  const allTouchedIds = new Set([...oldGroup, ...newGroup]);
  if (leavingMembers.length > 0) {
    await tx.productLink.deleteMany({
      where: {
        OR: [
          { productId: { in: leavingMembers }, linkedProductId: { in: [...allTouchedIds] } },
          { productId: { in: [...allTouchedIds] }, linkedProductId: { in: leavingMembers } },
        ],
      },
    });
  }

  // Close the remaining group into a full clique: every ordered pair within
  // it gets a ProductLink row. skipDuplicates makes this safe to run even
  // for pairs that are already linked.
  const finalGroup = [...newGroup];
  if (finalGroup.length > 1) {
    const pairs = [];
    for (const a of finalGroup) {
      for (const b of finalGroup) {
        if (a !== b) pairs.push({ productId: a, linkedProductId: b });
      }
    }
    await tx.productLink.createMany({ data: pairs, skipDuplicates: true });
  }
}

// linkedTo (see ProductLink in schema.prisma) resolves each cross-linked
// Product just enough to render a storefront card and an admin "currently
// linked" chip — slug/name/first image/first-variant price, NOT the full
// stockBalances-per-location/every-image shape the main product gets below.
// This matters because PRODUCT_INCLUDE is also used by GET /admin/products,
// which lists the WHOLE catalog at once (no pagination yet) — giving every
// linked product its own full nested stock/image join here would multiply
// that query's cost by however many links exist, for data no admin list or
// product-card view actually needs (storefront cards only show one image and
// one price; the admin picker only needs enough to show what's already
// linked, not full availability).
const PRODUCT_INCLUDE = {
  category: true,
  categoryTags: { include: { category: true } },
  images: { orderBy: { sortOrder: "asc" } },
  videos: { orderBy: { sortOrder: "asc" } },
  variants: {
    include: {
      stockBalances: { include: { location: true } },
    },
  },
  linkedTo: {
    include: {
      linkedProduct: {
        select: {
          id: true,
          slug: true,
          name: true,
          images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
          // Not take: 1 — the storefront picks the first ACTIVE variant for
          // card display (normalizeProductForCard), not just the first
          // created one, so a handful need to come along for it to pick from
          // correctly. Still bounded (not every variant on every link, which
          // for a single-variant product — the normal case today — is the
          // same one row either way).
          variants: {
            orderBy: { createdAt: "asc" },
            take: 5,
            select: {
              id: true,
              sku: true,
              priceCents: true,
              compareAtCents: true,
              isActive: true,
              // Needed so a linked product's storefront card can show a real
              // "Out of Stock" badge instead of a false one
              // (computeAvailability defaults to 0 when this is missing,
              // which would otherwise mislabel an in-stock linked product).
              stockBalances: { include: { location: true } },
            },
          },
        },
      },
    },
  },
};

// Staff-only superset of PRODUCT_INCLUDE: also loads the product's supplier,
// which is internal data. Deliberately a separate constant (not folded into
// PRODUCT_INCLUDE) so the two public storefront routes never even query it —
// every staff route (create/update/archive/admin list+detail) uses this one
// and passes `includeInternal: true` to serializeProduct.
const PRODUCT_INCLUDE_STAFF = {
  ...PRODUCT_INCLUDE,
  supplier: { select: { id: true, name: true } },
};

// A bare foreign-key violation on Product.supplierId would surface as a 500;
// check up front so a stale/forged id gets a normal 422 the admin form can
// show against the field. Inactive suppliers are intentionally still allowed:
// the form resends a product's current supplierId on every save, so rejecting
// a since-deactivated supplier here would block unrelated edits to that product.
async function assertSupplierExists(supplierId) {
  if (!supplierId) return;
  const supplier = await prisma.supplier.findUnique({ where: { id: supplierId }, select: { id: true } });
  if (!supplier) throw new ValidationError({ fieldErrors: { supplierId: ["Supplier not found"] } });
}

// A warranty note only makes sense on a warrantied product. Create: a product
// is warrantied only if explicitly ticked, so any note without
// `isWarrantied: true` is dropped. Update: only an explicit `isWarrantied:
// false` clears it — a PATCH that doesn't mention the flag (e.g. the Deals
// checkbox on the products list) must leave an existing warranty and its note
// untouched. Both mutate and return `productData`.
function normalizeWarrantyOnCreate(productData) {
  if (productData.isWarrantied !== true) productData.warrantyNote = null;
  return productData;
}

function normalizeWarrantyOnUpdate(productData) {
  if (productData.isWarrantied === false) productData.warrantyNote = null;
  return productData;
}

// POS's product search (apps/pos/components/checkout/ProductSearch.jsx) only
// ever reads variant sku/name/price/availability/thumbnail — it never shows
// full-size images, category, or description. Those extra relations are real
// Prisma-level round trips (category, categoryTags+category, every image)
// and real over-the-wire payload (full Cloudinary URLs/alt text for every
// image on every product) that POS fetches and immediately discards on every
// debounced keystroke. ?fields=minimal skips them, but still takes the
// single primary (lowest sortOrder) image per product so cart/search
// thumbnails have something to render — every other caller (storefront)
// is unaffected and keeps the full default shape.
const PRODUCT_INCLUDE_MINIMAL = {
  images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
  variants: {
    include: {
      stockBalances: { include: { location: true } },
    },
  },
};

function serializeProductMinimal(product) {
  return {
    id: product.id,
    name: product.name,
    imageUrl: product.images[0]?.url ?? null,
    variants: product.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      name: v.name,
      priceCents: v.priceCents,
      compareAtCents: v.compareAtCents,
      taxRatePercent: Number(v.taxRatePercent),
      isActive: v.isActive,
      availability: computeAvailability(v),
    })),
  };
}

// The admin product list's Category column should show the most specific
// (deepest) category a product belongs to, not necessarily whichever one
// happens to be the primary categoryId — admins can check a parent and a
// child together, and "primary" is just whichever was checked first (see
// apps/admin/components/products/CategoryMultiSelect.jsx). A category with a
// parentId is a subcategory; prefer the first subcategory found among the
// primary + secondary tags, falling back to the primary category.
function pickDisplayCategory(product) {
  const candidates = [
    ...(product.category ? [product.category] : []),
    ...(product.categoryTags ?? []).map((tag) => tag.category),
  ];
  const subcategory = candidates.find((c) => c.parentId);
  const chosen = subcategory ?? candidates[0] ?? null;
  return chosen ? { id: chosen.id, name: chosen.name, slug: chosen.slug } : null;
}

function computeAvailability(variant) {
  const byLocation = variant.stockBalances.map((sb) => ({
    locationId: sb.locationId,
    locationName: sb.location.name,
    locationType: sb.location.type,
    onHand: sb.onHand,
    reserved: sb.reserved,
    quarantined: sb.quarantined,
    // Floor-held units are excluded from the public storefront's available
    // count exactly like quarantined/reserved — a unit staff deliberately
    // held back for showroom display must never show as purchasable online.
    availableToSell: Math.max(0, sb.onHand - sb.reserved - sb.quarantined - sb.floorHold),
  }));
  const totalAvailable = byLocation.reduce((sum, l) => sum + l.availableToSell, 0);
  return { byLocation, totalAvailable };
}

// `includeCost` must default to false and must only ever be passed `true` by
// an admin route that has already checked the caller holds
// "catalog:cost:view" (see GET /admin/products below) — this function is
// also called directly by the two public storefront routes (GET /products,
// GET /products/:slug) with no auth at all, so costCents must never be
// reachable through any code path that doesn't explicitly opt in per-request.
//
// `includeInternal` follows the same rule for `brand` and `supplier` (staff-
// facing catalog data customers must never see): default false, passed `true`
// only by staff routes that loaded the product with PRODUCT_INCLUDE_STAFF.
function serializeProduct(product, { includeCost = false, includeInternal = false, includeReviews = false } = {}) {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    // Real aggregate from APPROVED reviews only — distinct from the
    // storefront's decorative homepageDisplayRating (lib/dailyRotation.js),
    // which this field is meant to eventually replace on pages that opt in
    // via includeReviews. Null (not 0) when there are no reviews yet, so a
    // caller can tell "no rating data" apart from "rated zero".
    ...(includeReviews
      ? {
          averageRating: product.reviews?.length
            ? Math.round((product.reviews.reduce((sum, r) => sum + r.rating, 0) / product.reviews.length) * 10) / 10
            : null,
          reviewCount: product.reviews?.length ?? 0,
          reviews: (product.reviews ?? []).map((r) => ({
            id: r.id,
            rating: r.rating,
            body: r.body,
            authorName: r.authorName,
            createdAt: r.createdAt,
          })),
        }
      : null),
    ...(includeInternal
      ? {
          brand: product.brand ?? null,
          supplierId: product.supplierId ?? null,
          supplier: product.supplier ? { id: product.supplier.id, name: product.supplier.name } : null,
        }
      : null),
    itemName: product.itemName,
    color: product.color,
    material: product.material,
    dimensions: product.dimensions,
    status: product.status,
    isDeal: product.isDeal,
    isWarrantied: product.isWarrantied,
    // Never returned unless the product is actually flagged warrantied, so a
    // leftover note on an un-ticked product can't reach the public storefront.
    warrantyNote: product.isWarrantied ? (product.warrantyNote ?? null) : null,
    category: product.category ? { id: product.category.id, name: product.category.name, slug: product.category.slug } : null,
    displayCategory: pickDisplayCategory(product),
    categories: (product.categoryTags ?? []).map((tag) => ({
      id: tag.category.id,
      name: tag.category.name,
      slug: tag.category.slug,
    })),
    images: product.images.map((img) => ({ id: img.id, url: img.url, publicId: img.publicId, altText: img.altText })),
    videos: product.videos.map((v) => ({ id: v.id, url: v.url, publicId: v.publicId })),
    variants: product.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      name: v.name,
      color: v.color,
      size: v.size,
      dimensions: {
        widthInches: v.widthInches,
        heightInches: v.heightInches,
        depthInches: v.depthInches,
        weightLbs: v.weightLbs,
      },
      priceCents: v.priceCents,
      compareAtCents: v.compareAtCents,
      ...(includeCost ? { costCents: v.costCents } : null),
      // Prisma Decimal, not a plain number — convert explicitly so the
      // client always gets a JSON number, not a Decimal.js-shaped object.
      taxRatePercent: Number(v.taxRatePercent),
      isActive: v.isActive,
      availability: computeAvailability(v),
    })),
    // Other, independently-sellable Products this one cross-links to (see
    // ProductLink in schema.prisma) — NOT this product's own color/size
    // variants, which are the `variants` array above. Each entry is the same
    // {id, slug, name, images, variants} shape as a normal product list item
    // (minus category — PRODUCT_INCLUDE's nested linkedTo.linkedProduct
    // doesn't fetch it, since the storefront only needs slug/image/price/sku
    // to render a card and link to the linked product's own page), so
    // existing card-normalizing code can consume it unchanged.
    linkedProducts: (product.linkedTo ?? []).map(({ linkedProduct: lp }) => ({
      id: lp.id,
      slug: lp.slug,
      name: lp.name,
      images: lp.images.map((img) => ({ url: img.url })),
      variants: lp.variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        priceCents: v.priceCents,
        compareAtCents: v.compareAtCents,
        isActive: v.isActive,
        availability: computeAvailability(v),
      })),
    })),
  };
}

// --- Public (storefront) ---------------------------------------------------

router.get(
  "/categories",
  asyncHandler(async (req, res) => {
    const categories = await prisma.category.findMany({
      orderBy: { sortOrder: "asc" },
    });
    res.json({ categories });
  })
);

router.get(
  "/products",
  asyncHandler(async (req, res) => {
    const { category, status, page = "1", pageSize = "24", sort, deals, fields, slugs } = req.query;
    const minimal = fields === "minimal";
    // Trimmed before the truthiness check below — an all-whitespace q (e.g.
    // a stray space from a trailing keystroke) would otherwise search for a
    // literal whitespace substring in name/description/sku instead of being
    // treated as "no search term", silently returning an arbitrary subset of
    // the catalog rather than everything.
    const q = typeof req.query.q === "string" ? req.query.q.trim() : undefined;

    // Comma-separated exact-slug lookup — e.g. the storefront homepage's
    // "recently price-updated" pool (app/page.jsx), which used to fetch each
    // of its ~65 slugs with its own GET /products/:slug request. That many
    // round trips inside a single "use cache" function routinely blew past
    // Next's cache-fill timeout; one IN-filtered query here replaces all of
    // them. Capped at 100 (MAX_SLUGS) for the same reason pageSize is capped
    // below — an unbounded list could otherwise build an arbitrarily large
    // Prisma `in` clause from a single request.
    const MAX_SLUGS = 100;
    const slugList =
      typeof slugs === "string"
        ? slugs
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, MAX_SLUGS)
        : null;

    const where = {
      ...(status ? { status } : { status: "ACTIVE" }),
      AND: [
        ...(slugList ? [{ slug: { in: slugList } }] : []),
        // Filtering server-side (rather than fetching a page of products and
        // checking isDeal client-side, as the storefront's /deals page used
        // to) matters because pageSize is capped at 100 — with more products
        // than that, a deal-flagged product past the first page was silently
        // invisible on the Deals page even though isDeal was true. The Deals
        // page shows only products staff have explicitly ticked — having a
        // markdown/compareAtCents price does not by itself qualify a product,
        // so staff retain full manual control over what appears there.
        ...(deals === "true" ? [{ isDeal: true }] : []),
        ...(category
          ? [{ OR: [{ category: { slug: category } }, { categoryTags: { some: { category: { slug: category } } } }] }]
          : []),
        ...(q
          ? [
              {
                OR: [
                  { name: { contains: escapeLikeWildcards(String(q)), mode: "insensitive" } },
                  { description: { contains: escapeLikeWildcards(String(q)), mode: "insensitive" } },
                  // Matches a scanned barcode/SKU too — the storefront search box
                  // and the POS product search both hit this same endpoint, and
                  // a cashier scanning an item expects the SKU itself to match,
                  // not just the product name/description happening to contain it.
                  { variants: { some: { sku: { contains: escapeLikeWildcards(String(q)), mode: "insensitive" } } } },
                ],
              },
            ]
          : []),
      ],
    };

    // A slug-list lookup wants every match returned, not one paginated page —
    // the caller already named the exact products it wants by slug.
    const take = slugList ? slugList.length : Math.min(100, Number(pageSize) || 24);
    const skip = slugList ? 0 : (Math.max(1, Number(page) || 1) - 1) * take;
    // Defaults to newest-first (unchanged behavior for existing callers, e.g.
    // the homepage's curated "Featured Furniture" row). Pass ?sort=oldest for
    // first-added-first ordering — used by the storefront's full listing
    // pages (/shop, /shop/[category], /deals, /wishlist, search).
    const orderBy = { createdAt: sort === "oldest" ? "asc" : "desc" };

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: minimal ? PRODUCT_INCLUDE_MINIMAL : PRODUCT_INCLUDE,
        orderBy,
        take,
        skip,
      }),
      prisma.product.count({ where }),
    ]);

    res.json({
      // Passed as a wrapped arrow, not the bare function reference: Array.map
      // calls its callback with (element, index, array) — serializeProduct's
      // second parameter is a destructured options object, and passing the
      // bare function would hand it `index` (a number) as that second arg,
      // throwing on every request ("Cannot destructure property 'includeCost'
      // of ... as it is not an object").
      products: products.map((p) => (minimal ? serializeProductMinimal(p) : serializeProduct(p))),
      pagination: { page: Number(page) || 1, pageSize: take, total },
    });
  })
);

router.get(
  "/products/:slug",
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findUnique({
      where: { slug: req.params.slug },
      include: {
        ...PRODUCT_INCLUDE,
        // Only ever APPROVED here — a 1-3 star PENDING review stays invisible
        // to every shopper (including the one who wrote it) until staff act
        // on it, per the moderation rule in POST /products/:slug/reviews
        // below. Newest first, same convention as everything else public-
        // facing that doesn't take an explicit ?sort.
        reviews: { where: { status: "APPROVED" }, orderBy: { createdAt: "desc" } },
      },
    });
    if (!product) throw new NotFoundError("Product not found");
    res.json({ product: serializeProduct(product, { includeReviews: true }) });
  })
);

// 4-5 star submissions publish immediately (no moderation queue — a glowing
// review has no real downside to showing right away). 1-3 star submissions
// land as PENDING and stay invisible on the storefront (see GET
// /products/:slug above) until a staff member approves or deletes them from
// the product's Reviews tab in the admin — see PATCH/DELETE
// /admin/reviews/:id further down. No auth: this is a public, guest-
// submittable form (same spirit as a guest checkout), not a staff action.
router.post(
  "/products/:slug/reviews",
  validateBody(reviewCreateSchema),
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findUnique({ where: { slug: req.params.slug }, select: { id: true } });
    if (!product) throw new NotFoundError("Product not found");

    const review = await prisma.review.create({
      data: {
        productId: product.id,
        rating: req.body.rating,
        body: req.body.body,
        authorName: req.body.authorName,
        authorEmail: req.body.authorEmail,
        status: req.body.rating >= 4 ? "APPROVED" : "PENDING",
      },
    });

    res.status(201).json({
      review: {
        id: review.id,
        rating: review.rating,
        body: review.body,
        authorName: review.authorName,
        status: review.status,
        createdAt: review.createdAt,
      },
    });
  })
);

// --- Staff (admin) -----------------------------------------------------

// Categories are only ever two levels deep (see
// apps/storefront/lib/categoryTree.js) — a category whose parent itself has
// a parentId would be a grandchild, which every consumer of the flat
// category list silently mishandles (dropped from buildCategoryTree,
// skipped in the rollup/pairing logic). Extracted from the route handler so
// it's directly testable the same way as this file's other exported helpers
// (pickDisplayCategory, syncProductLinksAsGroup, etc.) — no supertest/HTTP
// layer exists anywhere in this API.
async function createCategory({ name, slug, image, parentId, sortOrder }) {
  const existing = await prisma.category.findUnique({ where: { slug } });
  if (existing) {
    throw new ConflictError("A category with this slug already exists", { slug });
  }

  if (parentId) {
    const parent = await prisma.category.findUnique({ where: { id: parentId } });
    if (!parent) throw new NotFoundError("Parent category not found");
    if (parent.parentId) {
      throw new ConflictError("Categories can only be nested one level deep", { parentId });
    }
  }

  const resolvedSortOrder =
    sortOrder ??
    ((await prisma.category.aggregate({
      where: { parentId: parentId ?? null },
      _max: { sortOrder: true },
    }))._max.sortOrder ?? -1) + 1;

  return prisma.category.create({
    data: { name, slug, image, parentId: parentId ?? null, sortOrder: resolvedSortOrder },
  });
}

router.post(
  "/categories",
  requireAuth,
  requirePermission("catalog:write"),
  validateBody(categoryCreateSchema),
  asyncHandler(async (req, res) => {
    const category = await createCategory(req.body);
    res.status(201).json({ category });
  })
);

router.patch(
  "/categories/:id",
  requireAuth,
  requirePermission("catalog:write"),
  asyncHandler(async (req, res) => {
    const category = await prisma.category.update({
      where: { id: req.params.id },
      data: req.body,
    });
    res.json({ category });
  })
);

router.post(
  "/admin/images",
  requireAuth,
  requirePermission("catalog:write"),
  upload.array("images", 10),
  asyncHandler(async (req, res) => {
    const files = req.files || [];
    if (files.length === 0) {
      throw new ValidationError({ images: "At least one image file is required" });
    }
    const uploaded = await Promise.all(files.map((file) => uploadBufferToCloudinary(file.buffer)));
    const images = uploaded.map((result) => ({
      url: result.secure_url,
      publicId: result.public_id,
      altText: null,
    }));
    res.status(201).json({ images });
  })
);

router.post(
  "/admin/videos",
  requireAuth,
  requirePermission("catalog:write"),
  uploadVideo.array("videos", 5),
  asyncHandler(async (req, res) => {
    const files = req.files || [];
    if (files.length === 0) {
      throw new ValidationError({ videos: "At least one video file is required" });
    }
    const uploaded = await Promise.all(files.map((file) => uploadVideoBufferToCloudinary(file.buffer)));
    const videos = uploaded.map((result) => ({
      url: result.secure_url,
      publicId: result.public_id,
    }));
    res.status(201).json({ videos });
  })
);

router.post(
  "/products",
  requireAuth,
  requirePermission("catalog:write"),
  validateBody(productCreateSchema),
  asyncHandler(async (req, res) => {
    const { variants, images, videos, categoryIds, linkedProductIds, initialStock, ...productData } = req.body;
    await assertSupplierExists(productData.supplierId);
    normalizeWarrantyOnCreate(productData);
    // Secondary categories are purely additive to the primary categoryId —
    // dedupe so the same category never appears as both, which would violate
    // the ProductCategory composite primary key.
    const secondaryCategoryIds = (categoryIds ?? []).filter((id) => id !== productData.categoryId);
    // No self-link filter needed here (unlike PATCH below): this product's id
    // doesn't exist yet until tx.product.create() below runs, so the admin
    // form's search results — populated from already-existing products —
    // can never have offered this not-yet-created product as a candidate.
    const dedupedLinkIds = [...new Set(linkedProductIds ?? [])];

    // Product creation and its variants' StockBalance rows must commit
    // together: without a StockBalance row a variant is invisible on the
    // Inventory page and has no row for staff to adjust stock against, even
    // though the product looks normal (and sellable-looking, showing
    // "Available: 0") everywhere else. Two separate calls here previously let
    // a transient failure between them commit the product but silently skip
    // the stock rows — see docs/workflows/order-lifecycle.md.
    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          ...productData,
          variants: { create: variants },
          images: images ? { create: images.map((img, i) => ({ ...img, sortOrder: i })) } : undefined,
          videos: videos ? { create: videos.map((v, i) => ({ ...v, sortOrder: i })) } : undefined,
          categoryTags: secondaryCategoryIds.length
            ? { create: secondaryCategoryIds.map((categoryId) => ({ categoryId })) }
            : undefined,
        },
        include: PRODUCT_INCLUDE_STAFF,
      });

      // Every variant needs a StockBalance row to show up on the Inventory
      // page at all. This creates the row at onHand: 0 only; it is not a
      // stock receipt (no StockMovement is written), so a brand-new product
      // correctly stays "out of stock" until someone actually receives it.
      const locations = await tx.location.findMany({ where: { isActive: true }, select: { id: true } });
      if (locations.length > 0) {
        await tx.stockBalance.createMany({
          data: created.variants.flatMap((v) => locations.map((loc) => ({ variantId: v.id, locationId: loc.id }))),
          skipDuplicates: true,
        });
      }

      // Links the new product into a full clique with every selected product
      // (and whatever groups those products already belonged to) — see
      // syncProductLinksAsGroup. The new product can't have any existing
      // links of its own yet, so this only ever adds, never removes.
      if (dedupedLinkIds.length > 0) {
        await syncProductLinksAsGroup(tx, created.id, dedupedLinkIds);
      }

      return created;
    });

    // Optional initial on-hand counts entered on the New Product form's
    // Inventory section, keyed by Location.id. Applied as real stock
    // receipts via the same adjustStock() the Inventory page's "Adjust"
    // action uses — each writes a StockMovement + AuditLog row, same as any
    // other stock mutation, rather than silently setting onHand. Runs after
    // (not inside) the product-creation transaction since adjustStock has
    // its own transaction and locking; the StockBalance rows it needs
    // already exist at onHand: 0 from the step above.
    const stockEntries = Object.entries(initialStock ?? {}).filter(([, qty]) => qty > 0);
    if (stockEntries.length > 0) {
      const variantId = product.variants[0].id;
      for (const [locationId, quantity] of stockEntries) {
        await inventoryService.adjustStock({
          variantId,
          locationId,
          type: "ADJUSTMENT_INCREASE",
          quantity,
          reasonCode: "initial_stock",
          performedById: req.user.id,
        });
      }
    }

    // Refetch if either post-transaction step ran: stock receipts update
    // availability, and linked-product rows were written after `created` (and
    // its PRODUCT_INCLUDE snapshot) were already fetched inside the
    // transaction, so `product.linkedProducts` would otherwise still read
    // empty on the response to this very request.
    const finalProduct = stockEntries.length > 0 || dedupedLinkIds.length > 0
      ? await prisma.product.findUniqueOrThrow({ where: { id: product.id }, include: PRODUCT_INCLUDE_STAFF })
      : product;

    res.status(201).json({ product: serializeProduct(finalProduct, { includeInternal: true }) });
  })
);

router.patch(
  "/products/:id",
  requireAuth,
  requirePermission("catalog:write"),
  validateBody(productUpdateSchema),
  asyncHandler(async (req, res) => {
    const { variants, images, videos, categoryIds, linkedProductIds, ...productData } = req.body;
    await assertSupplierExists(productData.supplierId);
    normalizeWarrantyOnUpdate(productData);

    if (variants) {
      // Partial updates only: adjust price/sku/details on existing variants,
      // matched by id. Adding or removing variants on an existing product is
      // not supported through this endpoint — that's a deliberately separate,
      // more careful operation since it has stock/order-history implications.
      //
      // Must match by id, not sku: sku is itself an editable field here, so
      // matching on the newly submitted sku can never find the existing row
      // once it's been changed, silently dropping the update.
      await Promise.all(
        variants
          .filter((v) => v.id)
          .map(({ id, ...data }) =>
            prisma.variant.updateMany({
              where: { productId: req.params.id, id },
              data,
            })
          )
      );
    }

    if (images) {
      // Full replace: the admin form always submits the complete current
      // image list in display order, so sortOrder is recomputed from array
      // position rather than merged with existing rows.
      await prisma.productImage.deleteMany({ where: { productId: req.params.id } });
    }

    if (videos) {
      // Same full-replace semantics as images above.
      await prisma.productVideo.deleteMany({ where: { productId: req.params.id } });
    }

    if (categoryIds) {
      const secondaryCategoryIds = categoryIds.filter((id) => id !== (productData.categoryId ?? null));
      await prisma.productCategory.deleteMany({ where: { productId: req.params.id } });
      if (secondaryCategoryIds.length) {
        await prisma.productCategory.createMany({
          data: secondaryCategoryIds.map((categoryId) => ({ productId: req.params.id, categoryId })),
        });
      }
    }

    if (linkedProductIds) {
      // Full replace, like categoryIds above — maintained as a fully-connected
      // group rather than plain pairwise edges, and any member dropped from
      // the submission leaves the whole group, not just its edge to this
      // product. See syncProductLinksAsGroup.
      await syncProductLinksAsGroup(prisma, req.params.id, linkedProductIds);
    }

    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: {
        ...productData,
        images: images ? { create: images.map((img, i) => ({ ...img, sortOrder: i })) } : undefined,
        videos: videos ? { create: videos.map((v, i) => ({ ...v, sortOrder: i })) } : undefined,
      },
      include: PRODUCT_INCLUDE_STAFF,
    });

    res.json({ product: serializeProduct(product, { includeInternal: true }) });
  })
);

// Archive/unarchive is the normal, always-available "delete" for staff: it
// flips Product.status to ARCHIVED, which GET /products (storefront) already
// excludes by default (see that route's status filter above) — the product
// disappears from the live site immediately, with every Variant, StockBalance,
// StockMovement, OrderLine, Reservation, Transfer, and POLine left completely
// intact, so order/inventory history is never at risk. This is deliberately a
// separate, dedicated action from PATCH /products/:id's general-purpose
// status field so it gets its own audit action name (product.archive /
// product.unarchive), matching users.routes.js's isActive activate/deactivate
// pattern — a raw status PATCH would work but wouldn't leave this audit trail.
router.patch(
  "/products/:id/archive",
  requireAuth,
  requirePermission("catalog:write"),
  asyncHandler(async (req, res) => {
    const existing = await prisma.product.findUnique({ where: { id: req.params.id }, select: { id: true } });
    if (!existing) throw new NotFoundError("Product not found");

    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: { status: "ARCHIVED" },
      include: PRODUCT_INCLUDE_STAFF,
    });

    await prisma.auditLog.create({
      data: { userId: req.user.id, action: "product.archive", entityType: "Product", entityId: product.id },
    });

    res.json({ product: serializeProduct(product, { includeInternal: true }) });
  })
);

router.patch(
  "/products/:id/unarchive",
  requireAuth,
  requirePermission("catalog:write"),
  asyncHandler(async (req, res) => {
    const existing = await prisma.product.findUnique({ where: { id: req.params.id }, select: { id: true } });
    if (!existing) throw new NotFoundError("Product not found");

    // Lands back in DRAFT, not ACTIVE: restoring a product shouldn't make it
    // instantly live again without a staff member reviewing it first (price,
    // stock, photos may be stale after however long it sat archived) — the
    // same reasoning new products already go through via productCreateSchema's
    // default DRAFT status.
    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: { status: "DRAFT" },
      include: PRODUCT_INCLUDE_STAFF,
    });

    await prisma.auditLog.create({
      data: { userId: req.user.id, action: "product.unarchive", entityType: "Product", entityId: product.id },
    });

    res.json({ product: serializeProduct(product, { includeInternal: true }) });
  })
);

// A real, permanent delete — offered ONLY when none of this product's
// variants have ever touched the immutable/history-bearing tables (an
// append-only ledger, a placed order, an active reservation, a stock
// transfer, or a purchase-order line). Those five relations are all
// onDelete: Restrict in schema.prisma specifically so a hard delete can never
// silently destroy sales/audit history — this route checks for exactly that
// history up front and refuses with a clear 409 instead of letting the
// Prisma call fail with an opaque foreign-key-violation error. A product with
// no such history has nothing worth preserving, so hard-deleting it (which
// cascades to its Variants, StockBalance, PriceHistory, ProductImage,
// ProductCategory, and ProductLink rows — all onDelete: Cascade) is safe.
// For every other product, archive (above) is the only option, by design.
// Counts every row across the five history-bearing, onDelete: Restrict
// tables for a given set of variant ids. Extracted from the DELETE route
// below so tests can exercise the exact same check the route relies on,
// rather than a separately-maintained copy that could drift out of sync.
async function getProductDeleteBlockers(variantIds) {
  const [stockMovementCount, orderLineCount, reservationCount, transferCount, poLineCount] = await Promise.all([
    prisma.stockMovement.count({ where: { variantId: { in: variantIds } } }),
    prisma.orderLine.count({ where: { variantId: { in: variantIds } } }),
    prisma.reservation.count({ where: { variantId: { in: variantIds } } }),
    prisma.transfer.count({ where: { variantId: { in: variantIds } } }),
    prisma.pOLine.count({ where: { variantId: { in: variantIds } } }),
  ]);
  return { stockMovementCount, orderLineCount, reservationCount, transferCount, poLineCount };
}

router.delete(
  "/products/:id",
  requireAuth,
  requirePermission("catalog:write"),
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
      select: { id: true, name: true, variants: { select: { id: true } } },
    });
    if (!product) throw new NotFoundError("Product not found");

    const variantIds = product.variants.map((v) => v.id);
    const blockers = await getProductDeleteBlockers(variantIds);
    const historyCount = Object.values(blockers).reduce((sum, n) => sum + n, 0);

    if (historyCount > 0) {
      throw new ConflictError(
        "This product has stock, order, reservation, transfer, or purchase-order history and can't be permanently deleted — archive it instead.",
        blockers
      );
    }

    await prisma.product.delete({ where: { id: product.id } });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: "product.delete",
        entityType: "Product",
        entityId: product.id,
        metadata: { name: product.name },
      },
    });

    res.json({ success: true });
  })
);

router.get(
  "/admin/products",
  requireAuth,
  requirePermission("catalog:read"),
  asyncHandler(async (req, res) => {
    const { q, limit } = req.query;
    // ?q is additive — omitting it keeps this endpoint's existing behavior
    // (the full catalog, unfiltered) exactly as before, since the edit page
    // already depends on that to find one product client-side by id. Used by
    // both the Linked Products picker (apps/admin/components/products/
    // LinkedProductPicker.jsx, a small type-ahead dropdown that wants a tight
    // cap) and the Products list page's own search box (which wants more
    // than 20 results for a common term) — ?limit lets each caller choose,
    // defaulting to the picker's original 20 when omitted.
    const where = q
      ? {
          OR: [
            { name: { contains: escapeLikeWildcards(String(q)), mode: "insensitive" } },
            { variants: { some: { sku: { contains: escapeLikeWildcards(String(q)), mode: "insensitive" } } } },
          ],
        }
      : undefined;
    const products = await prisma.product.findMany({
      where,
      include: {
        ...PRODUCT_INCLUDE_STAFF,
        // Just a count, not the rows — the Products list only needs to know
        // whether to show the pending-review alert icon on a row, not render
        // the reviews themselves (that's the per-product Reviews tab, see
        // GET /admin/products/:id/reviews below).
        _count: { select: { reviews: { where: { status: "PENDING" } } } },
      },
      orderBy: { createdAt: "desc" },
      // Only caps the search path — the unfiltered (no ?q) call the edit page
      // relies on to load the full catalog is untouched.
      take: q ? Math.min(200, Number(limit) || 20) : undefined,
    });
    // Independent of "catalog:read" (required just to hit this route at all,
    // via requirePermission above) — a role can list/edit products without
    // seeing cost, so this is checked per-request rather than folded into
    // the route-level permission gate.
    const includeCost = req.user.permissions.has("catalog:cost:view");
    res.json({
      products: products.map((p) => ({
        ...serializeProduct(p, { includeCost, includeInternal: true }),
        pendingReviewCount: p._count.reviews,
      })),
    });
  })
);

// Lightweight catalog-wide lookup for the Bulk Images step's filename
// matcher — id/name/sku only, no images/stock/pricing, since the matching
// happens entirely client-side against filenames and would otherwise pull
// every product's full PRODUCT_INCLUDE_STAFF payload just to read a SKU.
// Registered BEFORE GET /admin/products/:id below — Express matches routes
// in registration order, and "/admin/products/:id" would otherwise swallow
// this literal path with :id = "media-lookup".
router.get(
  "/admin/products/media-lookup",
  requireAuth,
  requirePermission("catalog:write"),
  asyncHandler(async (req, res) => {
    const products = await prisma.product.findMany({
      select: { id: true, name: true, variants: { select: { id: true, sku: true } } },
      orderBy: { name: "asc" },
    });
    res.json({ products });
  })
);

// Purely additive: the Edit Product page (apps/admin/app/products/[id]/page.jsx)
// used to find "its" product by filtering the full GET /admin/products list
// client-side, because this endpoint didn't exist (see that file's prior
// comment). That meant loading every product + every variant + every image
// in the catalog just to edit one. This fetches exactly one.
router.get(
  "/admin/products/:id",
  requireAuth,
  requirePermission("catalog:read"),
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
      include: {
        ...PRODUCT_INCLUDE_STAFF,
        _count: { select: { reviews: { where: { status: "PENDING" } } } },
      },
    });
    if (!product) throw new NotFoundError("Product not found");

    const includeCost = req.user.permissions.has("catalog:cost:view");
    res.json({
      product: {
        ...serializeProduct(product, { includeCost, includeInternal: true }),
        pendingReviewCount: product._count.reviews,
      },
    });
  })
);

// --- Bulk import (admin Products "Bulk Import" wizard) ---------------------

// Splits the export's "Category" / "All Categories" style semicolon-joined
// text back into individual trimmed names, matching how
// apps/admin/app/products/page.jsx's buildProductCsv joins them on export —
// a round-tripped export is expected to map back onto the same categories it
// came from.
function splitNames(value) {
  return (value ?? "")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitUrls(value) {
  return (value ?? "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
}

// Resolves plain-text category names (as typed in a spreadsheet) against the
// real Category table, case-insensitively. Returns the matched ids in the
// same order as `names`, plus the subset of input names that matched nothing
// — a bulk-import row is never allowed to silently create a new category
// just because of a typo (see the preview route below, which surfaces
// `categoryUnmapped` instead so staff pick the right one or leave it blank).
// Matches case-insensitively AND tolerant of leading/trailing whitespace on
// either side — some existing Category/Supplier rows carry a stray trailing
// space (e.g. "Happy Homes " from a past manual entry), and Postgres's
// ILIKE/equals-insensitive compares whitespace literally, so a `WHERE name
// ILIKE 'happy homes'` query against that row simply never matches. Fetching
// every row here (both tables are small — dozens, not thousands) and
// trimming both sides in JS is what actually makes a round-tripped export
// (whose values came from these same untrimmed rows) map back correctly.
function trimmedLower(value) {
  return value.trim().toLowerCase();
}

// Fetched ONCE per request (both tables are small — dozens, not thousands —
// so one findMany each is cheap) and passed into resolveCategoryNames/
// resolveSupplierName below for every row to look up against in memory. A
// bulk-import file commonly has hundreds of rows; calling findMany from
// inside each row's own resolution (the original shape of this code) meant
// a 734-row file fired 1,400+ concurrent queries, which blew through
// Prisma's connection pool and surfaced as a flat "Internal server error"
// with no rows ever resolving — see catalog.bulkImport.routes.test.js's
// "resolves every row without exhausting the DB connection pool" test.
async function loadCategorySupplierLookup() {
  const [categories, suppliers] = await Promise.all([
    prisma.category.findMany({ select: { id: true, name: true } }),
    prisma.supplier.findMany({ select: { id: true, name: true } }),
  ]);
  return {
    categoryByTrimmedLowerName: new Map(categories.map((c) => [trimmedLower(c.name), c.id])),
    supplierByTrimmedLowerName: new Map(suppliers.map((s) => [trimmedLower(s.name), s])),
  };
}

function resolveCategoryNames(names, { categoryByTrimmedLowerName }) {
  if (names.length === 0) return { ids: [], unmatched: [] };
  const ids = [];
  const unmatched = [];
  for (const name of names) {
    const id = categoryByTrimmedLowerName.get(trimmedLower(name));
    if (id) ids.push(id);
    else unmatched.push(name);
  }
  return { ids: [...new Set(ids)], unmatched };
}

function resolveSupplierName(name, { supplierByTrimmedLowerName }) {
  if (!name) return { id: null, unmatched: false };
  const match = supplierByTrimmedLowerName.get(trimmedLower(name));
  return match ? { id: match.id, unmatched: false } : { id: null, unmatched: true };
}

// Shared by preview and commit: turns one validated CSV row into the same
// shape productCreateSchema/productUpdateSchema already expect, given this
// row's already-resolved categoryId/supplierId. Does not touch the database.
function buildProductDataFromRow(row, { categoryId, secondaryCategoryIds }) {
  const productData = {
    name: row.name,
    description: row.description || null,
    categoryId: categoryId ?? null,
    brand: row.brand || null,
    itemName: row.itemName || null,
    color: row.color || null,
    material: row.material || null,
    dimensions: row.dimensions || null,
    status: row.status,
    isWarrantied: Boolean(row.isWarrantied),
    warrantyNote: row.isWarrantied ? row.warrantyNote || null : null,
  };
  const variantData = {
    name: row.name,
    sku: row.sku,
    priceCents: Math.round(row.salePriceUsd * 100),
    compareAtCents: row.compareAtPriceUsd != null ? Math.round(row.compareAtPriceUsd * 100) : null,
    costCents: row.purchasePriceUsd != null ? Math.round(row.purchasePriceUsd * 100) : null,
    taxRatePercent: row.taxRatePercent,
  };
  const images = splitUrls(row.imageUrls).map((url) => ({ url, publicId: null, altText: null }));
  const videos = splitUrls(row.videoUrls).map((url) => ({ url, publicId: null }));
  return { productData, variantData, secondaryCategoryIds, images, videos };
}

// Pure dry-run: resolves each row's category/supplier names and tells the
// admin UI which rows will CREATE a new product, which will UPDATE an
// existing one (matched by SKU — the same identity rule PATCH /products/:id
// already uses for its own variants), and which need staff attention before
// commit will accept them. Nothing is written to the database here.
router.post(
  "/admin/products/bulk-import/preview",
  requireAuth,
  requirePermission("catalog:write"),
  validateBody(bulkImportRequestShapeSchema),
  asyncHandler(async (req, res) => {
    const { rows } = req.body;

    // Rows that fail their own schema (e.g. missing SKU/Sale Price) can't be
    // SKU-matched or category/supplier-resolved at all — collected up front
    // so the loop below only ever runs on structurally valid rows, and an
    // invalid row still gets a rowIndex/sku-shaped result the UI can render
    // in the same table as everything else.
    const parsedRows = rows.map((row) => bulkImportRowSchema.safeParse(row));

    const validRows = parsedRows.filter((p) => p.success).map((p) => p.data);
    const skus = validRows.map((r) => r.sku);
    const existingVariants = skus.length
      ? await prisma.variant.findMany({
          where: { sku: { in: skus } },
          select: { sku: true, productId: true, product: { select: { name: true } } },
        })
      : [];
    const variantBySku = new Map(existingVariants.map((v) => [v.sku.toLowerCase(), v]));

    // Duplicate SKUs within the file itself would otherwise both "match" the
    // same existing row independently and race each other on commit — flagged
    // per-row as an error rather than silently letting the last one win.
    const skuCounts = new Map();
    for (const row of validRows) skuCounts.set(row.sku.toLowerCase(), (skuCounts.get(row.sku.toLowerCase()) ?? 0) + 1);

    // One fetch for the whole request (see loadCategorySupplierLookup), not
    // one per row — resolveCategoryNames/resolveSupplierName below are now
    // synchronous lookups against this in-memory snapshot.
    const lookup = await loadCategorySupplierLookup();

    const results = parsedRows.map((parsed, i) => {
      const rawRow = rows[i];
      if (!parsed.success) {
        const fieldErrors = parsed.error.flatten().fieldErrors;
        const errors = Object.entries(fieldErrors).map(([field, messages]) => `${field}: ${messages[0]}`);
        return {
          rowIndex: rawRow?.rowIndex ?? i + 1,
          sku: typeof rawRow?.sku === "string" ? rawRow.sku : "",
          name: typeof rawRow?.name === "string" ? rawRow.name : "",
          match: "create",
          productId: null,
          existingProductName: null,
          categoryId: null,
          secondaryCategoryIds: [],
          categoryUnmapped: [],
          supplierId: null,
          supplierUnmapped: null,
          errors,
        };
      }

      const row = parsed.data;
      const errors = [];
      if ((skuCounts.get(row.sku.toLowerCase()) ?? 0) > 1) {
        errors.push(`Product ID "${row.sku}" appears more than once in this file.`);
      }

      const categoryNames = splitNames(row.categoryNames);
      const { ids: categoryIds, unmatched: categoryUnmatched } = resolveCategoryNames(categoryNames, lookup);
      const supplierResult = resolveSupplierName(row.supplierName, lookup);

      const existing = variantBySku.get(row.sku.toLowerCase());

      return {
        rowIndex: row.rowIndex,
        sku: row.sku,
        name: row.name,
        match: existing ? "update" : "create",
        productId: existing?.productId ?? null,
        existingProductName: existing?.product?.name ?? null,
        categoryId: categoryIds[0] ?? null,
        secondaryCategoryIds: categoryIds.slice(1),
        categoryUnmapped: categoryUnmatched,
        supplierId: supplierResult.id,
        supplierUnmapped: row.supplierName && supplierResult.unmatched ? row.supplierName : null,
        errors,
      };
    });

    res.json({ results });
  })
);

// Commits rows the admin UI has already resolved via preview above —
// categoryId/supplierId travel pre-resolved on each row (either auto-matched
// by preview, or fixed by staff from the "unmapped" review screen; a row left
// genuinely blank is valid too, same as leaving Category/Supplier empty on
// the normal product form). Each row commits in its own transaction so one
// bad row (e.g. a since-deleted categoryId) can't roll back every other row
// in the same file — the response reports per-row success/failure instead.
router.post(
  "/admin/products/bulk-import/commit",
  requireAuth,
  requirePermission("catalog:write"),
  validateBody(bulkImportRequestShapeSchema),
  asyncHandler(async (req, res) => {
    const { rows: rawRows } = req.body;
    const locations = await prisma.location.findMany({ where: { isActive: true }, select: { id: true, type: true } });
    // The CSV's Showroom/Warehouse Stock columns name a TYPE, not a specific
    // Location.id (unlike the New Product form's initialStock, which is
    // keyed by id) — resolving that to a location only makes sense when
    // there is exactly one active location of that type. More than one would
    // make "write this count to Showroom Stock" ambiguous as to which
    // physical location it means, so each stock column is only applied when
    // its type resolves unambiguously; otherwise that column is left
    // untouched for every row rather than guessing which location it meant.
    const showroomLocationId = (() => {
      const matches = locations.filter((l) => l.type === "SHOWROOM");
      return matches.length === 1 ? matches[0].id : null;
    })();
    const warehouseLocationId = (() => {
      const matches = locations.filter((l) => l.type === "WAREHOUSE");
      return matches.length === 1 ? matches[0].id : null;
    })();

    const results = [];
    for (const rawRow of rawRows) {
      // Parsed per-row, same reasoning as the preview route above: one
      // malformed row (e.g. committed straight from a hand-edited CSV that
      // skipped preview) must report as that row's own "failed" result, not
      // reject the whole commit and silently skip every valid row alongside it.
      const parsed = bulkImportCommitRowSchema.safeParse(rawRow);
      if (!parsed.success) {
        const fieldErrors = parsed.error.flatten().fieldErrors;
        const message = Object.entries(fieldErrors).map(([field, messages]) => `${field}: ${messages[0]}`).join(" ");
        results.push({
          rowIndex: rawRow?.rowIndex,
          sku: typeof rawRow?.sku === "string" ? rawRow.sku : "",
          status: "failed",
          error: message || "This row is invalid.",
        });
        continue;
      }
      const row = parsed.data;
      try {
        if (row.categoryId) {
          const category = await prisma.category.findUnique({ where: { id: row.categoryId }, select: { id: true } });
          if (!category) throw new ValidationError({ categoryId: ["Category not found"] });
        }
        await assertSupplierExists(row.supplierId);

        const { productData, variantData, secondaryCategoryIds, images, videos } = buildProductDataFromRow(row, {
          categoryId: row.categoryId,
          secondaryCategoryIds: row.secondaryCategoryIds ?? [],
        });

        const existingVariant = await prisma.variant.findUnique({
          where: { sku: row.sku },
          select: { id: true, productId: true },
        });

        let productId;
        let variantId;

        if (existingVariant) {
          // Update path: same field set PATCH /products/:id already writes,
          // applied directly since this row IS that product's full desired
          // state (not a partial admin-form submission) — images/videos from
          // the row are ADDED to whatever the product already has rather than
          // replacing it outright, since a re-exported-then-reimported CSV
          // round-trips the same image URLs and a full-replace would be a
          // silent no-op at best and a lost-upload risk at worst if the
          // export ever lagged behind an in-progress edit.
          await prisma.variant.update({ where: { id: existingVariant.id }, data: variantData });
          await prisma.product.update({
            where: { id: existingVariant.productId },
            data: productData,
          });
          if (secondaryCategoryIds.length || row.categoryId) {
            const allSecondary = secondaryCategoryIds.filter((id) => id !== row.categoryId);
            await prisma.productCategory.deleteMany({ where: { productId: existingVariant.productId } });
            if (allSecondary.length) {
              await prisma.productCategory.createMany({
                data: allSecondary.map((categoryId) => ({ productId: existingVariant.productId, categoryId })),
              });
            }
          }
          if (images.length) {
            const maxSort = await prisma.productImage.aggregate({
              where: { productId: existingVariant.productId },
              _max: { sortOrder: true },
            });
            await prisma.productImage.createMany({
              data: images.map((img, i) => ({
                ...img,
                productId: existingVariant.productId,
                sortOrder: (maxSort._max.sortOrder ?? -1) + 1 + i,
              })),
            });
          }
          if (videos.length) {
            const maxSort = await prisma.productVideo.aggregate({
              where: { productId: existingVariant.productId },
              _max: { sortOrder: true },
            });
            await prisma.productVideo.createMany({
              data: videos.map((v, i) => ({
                ...v,
                productId: existingVariant.productId,
                sortOrder: (maxSort._max.sortOrder ?? -1) + 1 + i,
              })),
            });
          }
          productId = existingVariant.productId;
          variantId = existingVariant.id;

          // Stock is applied as a signed DELTA against current on-hand, not an
          // overwrite — adjustStock writes a real StockMovement/AuditLog row,
          // same as the Inventory page's manual "Adjust" action, so a bulk
          // import's stock correction is exactly as auditable as any other
          // stock mutation (see docs/workflows/order-lifecycle.md). Omitted
          // columns (undefined, not 0) leave that location's stock untouched.
          for (const [stockValue, locationId] of [
            [row.showroomStock, showroomLocationId],
            [row.warehouseStock, warehouseLocationId],
          ]) {
            if (stockValue == null || !locationId) continue;
            const balance = await prisma.stockBalance.findUnique({
              where: { variantId_locationId: { variantId: existingVariant.id, locationId } },
            });
            const currentOnHand = balance?.onHand ?? 0;
            const delta = stockValue - currentOnHand;
            if (delta !== 0) {
              await inventoryService.adjustStock({
                variantId: existingVariant.id,
                locationId,
                type: delta > 0 ? "ADJUSTMENT_INCREASE" : "ADJUSTMENT_DECREASE",
                quantity: Math.abs(delta),
                reasonCode: "bulk_import",
                performedById: req.user.id,
              });
            }
          }
        } else {
          // Create path: mirrors POST /products — slug auto-generated from
          // name when the row didn't provide one, de-duplicated the same way
          // a human would have to (appending -2, -3, ...) since a bulk file
          // commonly has many rows sharing a near-identical name.
          const baseSlug =
            row.slug ||
            row.name
              .toLowerCase()
              .trim()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/(^-|-$)/g, "") ||
            row.sku.toLowerCase();
          let slug = baseSlug;
          let suffix = 2;
          while (await prisma.product.findUnique({ where: { slug }, select: { id: true } })) {
            slug = `${baseSlug}-${suffix++}`;
          }

          const created = await prisma.$transaction(async (tx) => {
            const product = await tx.product.create({
              data: {
                ...productData,
                slug,
                variants: { create: [variantData] },
                images: images.length ? { create: images.map((img, i) => ({ ...img, sortOrder: i })) } : undefined,
                videos: videos.length ? { create: videos.map((v, i) => ({ ...v, sortOrder: i })) } : undefined,
                categoryTags: secondaryCategoryIds.length
                  ? { create: secondaryCategoryIds.map((categoryId) => ({ categoryId })) }
                  : undefined,
              },
              include: { variants: true },
            });
            if (locations.length > 0) {
              await tx.stockBalance.createMany({
                data: product.variants.flatMap((v) => locations.map((loc) => ({ variantId: v.id, locationId: loc.id }))),
                skipDuplicates: true,
              });
            }
            return product;
          });

          productId = created.id;
          variantId = created.variants[0].id;

          for (const [stockValue, locationId] of [
            [row.showroomStock, showroomLocationId],
            [row.warehouseStock, warehouseLocationId],
          ]) {
            if (!stockValue || !locationId) continue;
            await inventoryService.adjustStock({
              variantId,
              locationId,
              type: "ADJUSTMENT_INCREASE",
              quantity: stockValue,
              reasonCode: "bulk_import",
              performedById: req.user.id,
            });
          }
        }

        results.push({ rowIndex: row.rowIndex, sku: row.sku, status: existingVariant ? "updated" : "created", productId, variantId });
      } catch (err) {
        results.push({
          rowIndex: row.rowIndex,
          sku: row.sku,
          status: "failed",
          error: err instanceof ApiError ? err.message : "Failed to import this row.",
        });
      }
    }

    res.json({ results });
  })
);

// Appends already-uploaded Cloudinary images/videos to existing products by
// SKU — the Bulk Images step's final "attach" call, run after staff have
// already uploaded files via the existing POST /admin/images and
// /admin/videos endpoints and matched each one to a SKU client-side. Always
// additive (never replaces existing images/videos), unlike PATCH
// /products/:id's full-replace semantics — this step runs independently of
// any single product edit and must never be able to silently drop photos
// another staff member added moments earlier.
router.post(
  "/admin/products/bulk-attach-media",
  requireAuth,
  requirePermission("catalog:write"),
  validateBody(bulkAttachMediaSchema),
  asyncHandler(async (req, res) => {
    const { attachments } = req.body;
    const skus = attachments.map((a) => a.sku);
    const variants = await prisma.variant.findMany({
      where: { sku: { in: skus } },
      select: { sku: true, productId: true },
    });
    const productIdBySku = new Map(variants.map((v) => [v.sku.toLowerCase(), v.productId]));

    const results = [];
    for (const attachment of attachments) {
      const productId = productIdBySku.get(attachment.sku.toLowerCase());
      if (!productId) {
        results.push({ sku: attachment.sku, status: "failed", error: "No product matches this Product ID." });
        continue;
      }
      try {
        if (attachment.images?.length) {
          const maxSort = await prisma.productImage.aggregate({ where: { productId }, _max: { sortOrder: true } });
          await prisma.productImage.createMany({
            data: attachment.images.map((img, i) => ({
              ...img,
              productId,
              sortOrder: (maxSort._max.sortOrder ?? -1) + 1 + i,
            })),
          });
        }
        if (attachment.videos?.length) {
          const maxSort = await prisma.productVideo.aggregate({ where: { productId }, _max: { sortOrder: true } });
          await prisma.productVideo.createMany({
            data: attachment.videos.map((v, i) => ({
              ...v,
              productId,
              sortOrder: (maxSort._max.sortOrder ?? -1) + 1 + i,
            })),
          });
        }
        results.push({ sku: attachment.sku, status: "attached", productId });
      } catch {
        results.push({ sku: attachment.sku, status: "failed", error: "Failed to attach media to this product." });
      }
    }

    res.json({ results });
  })
);

// --- Reviews (staff moderation) ------------------------------------------

// Polled by the admin sidebar's Products nav badge (mirrors
// NotificationBell.jsx's "/pos/registers/pending-reopens" poll-for-a-count
// pattern) — a single lightweight count, not the full pending list, so the
// badge doesn't have to load every product just to show a number.
router.get(
  "/admin/reviews/pending-count",
  requireAuth,
  requirePermission("catalog:read"),
  asyncHandler(async (req, res) => {
    const count = await prisma.review.count({ where: { status: "PENDING" } });
    res.json({ count });
  })
);

// All of a product's reviews (both APPROVED and PENDING) for its admin edit
// page's Reviews tab — unlike the public GET /products/:slug, staff need to
// see PENDING ones too in order to moderate them.
router.get(
  "/admin/products/:id/reviews",
  requireAuth,
  requirePermission("catalog:read"),
  asyncHandler(async (req, res) => {
    const product = await prisma.product.findUnique({ where: { id: req.params.id }, select: { id: true } });
    if (!product) throw new NotFoundError("Product not found");

    const reviews = await prisma.review.findMany({
      where: { productId: req.params.id },
      orderBy: { createdAt: "desc" },
    });
    res.json({ reviews });
  })
);

// Publishes a PENDING (1-3 star) review as-is — staff can approve or delete,
// never edit the text/rating (keeps the published review exactly what the
// customer wrote). Approving an already-APPROVED review is a harmless no-op,
// not an error, since the admin UI doesn't need to special-case that state.
router.patch(
  "/admin/reviews/:id/approve",
  requireAuth,
  requirePermission("catalog:write"),
  asyncHandler(async (req, res) => {
    const review = await prisma.review.findUnique({ where: { id: req.params.id } });
    if (!review) throw new NotFoundError("Review not found");

    const updated = await prisma.review.update({ where: { id: review.id }, data: { status: "APPROVED" } });
    res.json({ review: updated });
  })
);

router.delete(
  "/admin/reviews/:id",
  requireAuth,
  requirePermission("catalog:write"),
  asyncHandler(async (req, res) => {
    const review = await prisma.review.findUnique({ where: { id: req.params.id } });
    if (!review) throw new NotFoundError("Review not found");

    await prisma.review.delete({ where: { id: review.id } });
    res.json({ success: true });
  })
);

module.exports = router;
module.exports.pickDisplayCategory = pickDisplayCategory;
module.exports.syncProductLinksAsGroup = syncProductLinksAsGroup;
module.exports.getProductDeleteBlockers = getProductDeleteBlockers;
module.exports.serializeProduct = serializeProduct;
module.exports.PRODUCT_INCLUDE_STAFF = PRODUCT_INCLUDE_STAFF;
module.exports.assertSupplierExists = assertSupplierExists;
module.exports.createCategory = createCategory;
module.exports.normalizeWarrantyOnCreate = normalizeWarrantyOnCreate;
module.exports.normalizeWarrantyOnUpdate = normalizeWarrantyOnUpdate;
