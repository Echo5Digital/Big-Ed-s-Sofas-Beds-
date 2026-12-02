const bcrypt = require("bcryptjs");
const request = require("supertest");
const { prisma } = require("@big-eds/database");
const { createApp } = require("../app");
const { signAccessToken, ACCESS_COOKIE } = require("../lib/tokens");

// HTTP-level coverage for the admin Products "Bulk Import" wizard's three new
// endpoints (preview / commit / bulk-attach-media), plus media-lookup. Runs
// against the real dev database (no Prisma mock layer in this repo, same
// convention as orders.admin-list.routes.test.js).
describe("catalog.routes — bulk import", () => {
  const app = createApp();
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let managerUser;
  let managerCookie;
  let category;
  let supplier;
  let existingProduct;
  let existingVariant;
  let showroom;
  let warehouse;
  const createdProductIds = [];

  beforeAll(async () => {
    const managerRole = await prisma.role.findUniqueOrThrow({ where: { name: "MANAGER" } });
    const passwordHash = await bcrypt.hash("TestPassword123!", 10);
    managerUser = await prisma.user.create({
      data: {
        email: `bulk-import-manager-${suffix}@example.com`,
        passwordHash,
        firstName: "Bulk Import",
        lastName: "Manager",
        isActive: true,
        roles: { create: { roleId: managerRole.id } },
      },
    });
    managerCookie = `${ACCESS_COOKIE}=${signAccessToken({ sub: managerUser.id })}`;

    category = await prisma.category.create({
      data: { name: `Bulk Import Test Category ${suffix}`, slug: `bulk-import-test-category-${suffix}` },
    });
    supplier = await prisma.supplier.create({
      data: { name: `Bulk Import Test Supplier ${suffix}` },
    });
    // The bulk-import commit route resolves "Showroom Stock"/"Warehouse
    // Stock" to a location by TYPE, and only applies it when exactly one
    // active location of that type exists (an ambiguous match is left
    // untouched rather than guessed at) — so this must reuse the real
    // seeded Showroom/Warehouse rather than creating a second one of either
    // type, which would make every stock column ambiguous for the whole
    // test run, not just these tests.
    showroom = await prisma.location.findFirstOrThrow({ where: { type: "SHOWROOM", isActive: true } });
    warehouse = await prisma.location.findFirstOrThrow({ where: { type: "WAREHOUSE", isActive: true } });

    existingProduct = await prisma.product.create({
      data: {
        name: `Bulk Import Existing Product ${suffix}`,
        slug: `bulk-import-existing-product-${suffix}`,
        status: "ACTIVE",
        variants: { create: [{ sku: `BULK-EXIST-${suffix}`, name: "Existing", priceCents: 10000 }] },
      },
      include: { variants: true },
    });
    createdProductIds.push(existingProduct.id);
    existingVariant = existingProduct.variants[0];
    await prisma.stockBalance.createMany({
      data: [
        { variantId: existingVariant.id, locationId: showroom.id, onHand: 2 },
        { variantId: existingVariant.id, locationId: warehouse.id, onHand: 5 },
      ],
    });
  });

  afterAll(async () => {
    for (const id of createdProductIds) {
      const variants = await prisma.variant.findMany({ where: { productId: id }, select: { id: true } });
      const variantIds = variants.map((v) => v.id);
      await prisma.stockMovement.deleteMany({ where: { variantId: { in: variantIds } } });
      await prisma.stockBalance.deleteMany({ where: { variantId: { in: variantIds } } });
      await prisma.productImage.deleteMany({ where: { productId: id } });
      await prisma.productVideo.deleteMany({ where: { productId: id } });
      await prisma.productCategory.deleteMany({ where: { productId: id } });
      await prisma.variant.deleteMany({ where: { productId: id } });
      await prisma.product.delete({ where: { id } }).catch(() => {});
    }
    await prisma.supplier.delete({ where: { id: supplier.id } }).catch(() => {});
    await prisma.category.delete({ where: { id: category.id } }).catch(() => {});
    await prisma.userRole.deleteMany({ where: { userId: managerUser.id } });
    await prisma.user.delete({ where: { id: managerUser.id } });
  });

  describe("POST /admin/products/bulk-import/preview", () => {
    it("flags a row with no SKU match as create, and resolves a known category/supplier name", async () => {
      const res = await request(app)
        .post("/api/catalog/admin/products/bulk-import/preview")
        .set("Cookie", managerCookie)
        .send({
          rows: [
            {
              rowIndex: 1,
              name: "Brand New Bulk Product",
              sku: `BULK-NEW-${suffix}`,
              salePriceUsd: 499.99,
              categoryNames: category.name,
              supplierName: supplier.name,
            },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.results).toHaveLength(1);
      const [result] = res.body.results;
      expect(result.match).toBe("create");
      expect(result.categoryId).toBe(category.id);
      expect(result.categoryUnmapped).toEqual([]);
      expect(result.supplierId).toBe(supplier.id);
      expect(result.supplierUnmapped).toBeNull();
      expect(result.errors).toEqual([]);
    });

    // Regression test: a real Supplier/Category row can carry a stray
    // leading/trailing space from past manual entry (e.g. "Happy Homes "),
    // and Postgres's ILIKE/equals-insensitive treats that whitespace as a
    // real character, not noise to ignore — so a clean "Happy Homes" typed
    // into (or round-tripped from) a CSV used to come back unmapped even
    // though the supplier obviously exists. resolveCategoryNames/
    // resolveSupplierName now compare trimmed values in JS instead of
    // relying on an exact SQL match.
    it("resolves a category/supplier name even when the stored row has extra whitespace", async () => {
      const paddedCategory = await prisma.category.create({
        data: { name: `  Padded Category ${suffix}  `, slug: `padded-category-${suffix}` },
      });
      const paddedSupplier = await prisma.supplier.create({ data: { name: `  Padded Supplier ${suffix}  ` } });

      try {
        const res = await request(app)
          .post("/api/catalog/admin/products/bulk-import/preview")
          .set("Cookie", managerCookie)
          .send({
            rows: [
              {
                rowIndex: 1,
                name: "Whitespace Match Test",
                sku: `BULK-WHITESPACE-${suffix}`,
                salePriceUsd: 10,
                categoryNames: `Padded Category ${suffix}`, // typed clean, stored padded
                supplierName: `Padded Supplier ${suffix}`,
              },
            ],
          });

        expect(res.status).toBe(200);
        const [result] = res.body.results;
        expect(result.categoryId).toBe(paddedCategory.id);
        expect(result.categoryUnmapped).toEqual([]);
        expect(result.supplierId).toBe(paddedSupplier.id);
        expect(result.supplierUnmapped).toBeNull();
      } finally {
        await prisma.category.delete({ where: { id: paddedCategory.id } });
        await prisma.supplier.delete({ where: { id: paddedSupplier.id } });
      }
    });

    it("flags an existing SKU as update and surfaces the matched product", async () => {
      const res = await request(app)
        .post("/api/catalog/admin/products/bulk-import/preview")
        .set("Cookie", managerCookie)
        .send({ rows: [{ rowIndex: 1, name: existingProduct.name, sku: existingVariant.sku, salePriceUsd: 150 }] });

      expect(res.status).toBe(200);
      const [result] = res.body.results;
      expect(result.match).toBe("update");
      expect(result.productId).toBe(existingProduct.id);
    });

    it("flags an unresolvable category/supplier name as unmapped instead of auto-creating it", async () => {
      const res = await request(app)
        .post("/api/catalog/admin/products/bulk-import/preview")
        .set("Cookie", managerCookie)
        .send({
          rows: [
            {
              rowIndex: 1,
              name: "Typo Category Product",
              sku: `BULK-TYPO-${suffix}`,
              salePriceUsd: 99,
              categoryNames: "Definitely Not A Real Category",
              supplierName: "Definitely Not A Real Supplier",
            },
          ],
        });

      expect(res.status).toBe(200);
      const [result] = res.body.results;
      expect(result.categoryId).toBeNull();
      expect(result.categoryUnmapped).toEqual(["Definitely Not A Real Category"]);
      expect(result.supplierUnmapped).toBe("Definitely Not A Real Supplier");

      const stillMissing = await prisma.category.findFirst({ where: { name: "Definitely Not A Real Category" } });
      expect(stillMissing).toBeNull();
    });

    it("flags duplicate SKUs within the same file as a row error", async () => {
      const sku = `BULK-DUPE-${suffix}`;
      const res = await request(app)
        .post("/api/catalog/admin/products/bulk-import/preview")
        .set("Cookie", managerCookie)
        .send({
          rows: [
            { rowIndex: 1, name: "Dupe A", sku, salePriceUsd: 50 },
            { rowIndex: 2, name: "Dupe B", sku, salePriceUsd: 60 },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.results[0].errors.length).toBeGreaterThan(0);
      expect(res.body.results[1].errors.length).toBeGreaterThan(0);
    });

    // Regression test: validateBody used to run bulkImportRowSchema against
    // the WHOLE `rows` array in one shot, so a single structurally-invalid
    // row (e.g. missing the required Sale Price) rejected the entire request
    // with one generic 422 — every other, perfectly valid row in the same
    // file was never even looked at. Each row is now parsed individually
    // inside the route so the good row still gets a normal preview result
    // and only the bad row reports an error.
    it("surfaces a structurally invalid row as its own error instead of rejecting the whole preview request", async () => {
      const res = await request(app)
        .post("/api/catalog/admin/products/bulk-import/preview")
        .set("Cookie", managerCookie)
        .send({
          rows: [
            { rowIndex: 1, name: "Valid Row", sku: `BULK-VALID-${suffix}`, salePriceUsd: 42 },
            { rowIndex: 2, name: "Missing Price Row", sku: `BULK-INVALID-${suffix}` },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.results).toHaveLength(2);
      expect(res.body.results[0].errors).toEqual([]);
      expect(res.body.results[0].match).toBe("create");
      expect(res.body.results[1].errors.length).toBeGreaterThan(0);
    });

    // Regression test: resolveCategoryNames/resolveSupplierName used to each
    // run their own prisma.category/supplier.findMany() call from INSIDE the
    // per-row Promise.all — fine for a 1-2 row test fixture, but a real
    // ~700-row export fired 1,400+ concurrent queries, blew through the
    // Prisma connection pool, and surfaced to staff as a flat "Internal
    // server error" with every row showing "No records found" (the actual
    // bug report this guards against). The lookup is now fetched once per
    // request (loadCategorySupplierLookup) and resolved in memory per row —
    // this sends enough rows that the old code would have reliably failed.
    it("resolves every row without exhausting the DB connection pool on a large file", async () => {
      const rowCount = 500;
      const rows = Array.from({ length: rowCount }, (_, i) => ({
        rowIndex: i + 1,
        name: `Scale Test Product ${suffix}-${i}`,
        sku: `BULK-SCALE-${suffix}-${i}`,
        salePriceUsd: 10 + i,
        categoryNames: category.name,
        supplierName: supplier.name,
      }));

      const res = await request(app)
        .post("/api/catalog/admin/products/bulk-import/preview")
        .set("Cookie", managerCookie)
        .send({ rows });

      expect(res.status).toBe(200);
      expect(res.body.results).toHaveLength(rowCount);
      expect(res.body.results.every((r) => r.categoryId === category.id)).toBe(true);
      expect(res.body.results.every((r) => r.supplierId === supplier.id)).toBe(true);
      expect(res.body.results.every((r) => r.errors.length === 0)).toBe(true);
    });
  });

  describe("POST /admin/products/bulk-import/commit", () => {
    it("creates a new product+variant for a row with no SKU match, applying initial stock as real StockMovements", async () => {
      const sku = `BULK-COMMIT-NEW-${suffix}`;
      const res = await request(app)
        .post("/api/catalog/admin/products/bulk-import/commit")
        .set("Cookie", managerCookie)
        .send({
          rows: [
            {
              rowIndex: 1,
              name: "Bulk Commit New Product",
              sku,
              salePriceUsd: 299.5,
              showroomStock: 3,
              warehouseStock: 7,
              categoryId: category.id,
            },
          ],
        });

      expect(res.status).toBe(200);
      const [result] = res.body.results;
      expect(result.status).toBe("created");
      createdProductIds.push(result.productId);

      const variant = await prisma.variant.findUnique({ where: { id: result.variantId } });
      expect(variant.priceCents).toBe(29950);

      const balances = await prisma.stockBalance.findMany({ where: { variantId: result.variantId } });
      const showroomBalance = balances.find((b) => b.locationId === showroom.id);
      const warehouseBalance = balances.find((b) => b.locationId === warehouse.id);
      expect(showroomBalance.onHand).toBe(3);
      expect(warehouseBalance.onHand).toBe(7);

      const movements = await prisma.stockMovement.findMany({ where: { variantId: result.variantId } });
      expect(movements.length).toBeGreaterThanOrEqual(2);
      expect(movements.every((m) => m.reasonCode === "bulk_import")).toBe(true);
    });

    it("updates an existing product by SKU match and applies the stock difference as a signed delta", async () => {
      const res = await request(app)
        .post("/api/catalog/admin/products/bulk-import/commit")
        .set("Cookie", managerCookie)
        .send({
          rows: [
            {
              rowIndex: 1,
              name: "Updated Name For Existing",
              sku: existingVariant.sku,
              salePriceUsd: 175,
              showroomStock: 10, // was 2 -> +8
              warehouseStock: 1, // was 5 -> -4
            },
          ],
        });

      expect(res.status).toBe(200);
      const [result] = res.body.results;
      expect(result.status).toBe("updated");
      expect(result.productId).toBe(existingProduct.id);

      const product = await prisma.product.findUnique({ where: { id: existingProduct.id } });
      expect(product.name).toBe("Updated Name For Existing");

      const variant = await prisma.variant.findUnique({ where: { id: existingVariant.id } });
      expect(variant.priceCents).toBe(17500);

      const balances = await prisma.stockBalance.findMany({ where: { variantId: existingVariant.id } });
      expect(balances.find((b) => b.locationId === showroom.id).onHand).toBe(10);
      expect(balances.find((b) => b.locationId === warehouse.id).onHand).toBe(1);
    });

    it("reports a failed row without rolling back other rows in the same commit", async () => {
      const goodSku = `BULK-COMMIT-GOOD-${suffix}`;
      const res = await request(app)
        .post("/api/catalog/admin/products/bulk-import/commit")
        .set("Cookie", managerCookie)
        .send({
          rows: [
            { rowIndex: 1, name: "Good Row", sku: goodSku, salePriceUsd: 42 },
            {
              rowIndex: 2,
              name: "Bad Category Row",
              sku: `BULK-COMMIT-BAD-${suffix}`,
              salePriceUsd: 42,
              categoryId: "00000000-0000-0000-0000-000000000000",
            },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.results[0].status).toBe("created");
      createdProductIds.push(res.body.results[0].productId);
      expect(res.body.results[1].status).toBe("failed");

      const goodProduct = await prisma.product.findFirst({ where: { variants: { some: { sku: goodSku } } } });
      expect(goodProduct).not.toBeNull();
    });

    // Same regression as preview's "surfaces a structurally invalid row"
    // test above, for the commit route's own validateBody call.
    it("reports a structurally invalid row as failed instead of rejecting the whole commit", async () => {
      const goodSku = `BULK-COMMIT-SHAPE-GOOD-${suffix}`;
      const res = await request(app)
        .post("/api/catalog/admin/products/bulk-import/commit")
        .set("Cookie", managerCookie)
        .send({
          rows: [
            { rowIndex: 1, name: "Good Shape Row", sku: goodSku, salePriceUsd: 42 },
            { rowIndex: 2, name: "No Price Row", sku: `BULK-COMMIT-SHAPE-BAD-${suffix}` },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.results[0].status).toBe("created");
      createdProductIds.push(res.body.results[0].productId);
      expect(res.body.results[1].status).toBe("failed");

      const goodProduct = await prisma.product.findFirst({ where: { variants: { some: { sku: goodSku } } } });
      expect(goodProduct).not.toBeNull();
    });
  });

  describe("GET /admin/products/media-lookup", () => {
    it("returns id/name/sku for products across the whole catalog", async () => {
      const res = await request(app).get("/api/catalog/admin/products/media-lookup").set("Cookie", managerCookie);

      expect(res.status).toBe(200);
      const match = res.body.products.find((p) => p.id === existingProduct.id);
      expect(match).toBeTruthy();
      expect(match.variants[0].sku).toBe(existingVariant.sku);
    });
  });

  describe("POST /admin/products/bulk-attach-media", () => {
    it("appends images/videos to an existing product by SKU without removing anything already there", async () => {
      await prisma.productImage.create({
        data: { productId: existingProduct.id, url: "https://example.com/pre-existing.jpg", sortOrder: 0 },
      });

      const res = await request(app)
        .post("/api/catalog/admin/products/bulk-attach-media")
        .set("Cookie", managerCookie)
        .send({
          attachments: [
            {
              sku: existingVariant.sku,
              images: [{ url: "https://example.com/new-bulk-image.jpg" }],
              videos: [{ url: "https://example.com/new-bulk-video.mp4" }],
            },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.results[0].status).toBe("attached");

      const images = await prisma.productImage.findMany({ where: { productId: existingProduct.id }, orderBy: { sortOrder: "asc" } });
      expect(images).toHaveLength(2);
      expect(images[0].url).toBe("https://example.com/pre-existing.jpg");
      expect(images[1].url).toBe("https://example.com/new-bulk-image.jpg");

      const videos = await prisma.productVideo.findMany({ where: { productId: existingProduct.id } });
      expect(videos).toHaveLength(1);
    });

    it("reports a failed attachment for a SKU that matches no product", async () => {
      const res = await request(app)
        .post("/api/catalog/admin/products/bulk-attach-media")
        .set("Cookie", managerCookie)
        .send({ attachments: [{ sku: `NO-SUCH-SKU-${suffix}`, images: [{ url: "https://example.com/orphan.jpg" }] }] });

      expect(res.status).toBe(200);
      expect(res.body.results[0].status).toBe("failed");
    });
  });
});
