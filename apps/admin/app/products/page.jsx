"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Download, MessageSquare, PlusCircle, Search, Trash2, Upload } from "lucide-react";
import RequireAuth from "@/components/layout/RequireAuth";
import PageHeader from "@/components/ui/PageHeader";
import DataTable from "@/components/ui/DataTable";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { api, ApiClientError } from "@/lib/api/client";
import { formatCentsAsCurrency } from "@/lib/formatCurrency";

const STATUS_TONE = { ACTIVE: "success", DRAFT: "default", ARCHIVED: "warning" };

const SEARCH_DEBOUNCE_MS = 300;

// Column names and order mirror the New/Edit Product form fields exactly
// (apps/admin/app/products/new/page.jsx, apps/admin/app/products/[id]/page.jsx
// — both forms share the same fields), tab by tab: General, Inventory,
// Category, Attributes, Linked Products, Warranty. "Image URLs"/"Video URLs"
// append the Cloudinary links the form's pickers manage, and "Showroom
// Stock"/"Warehouse Stock" append the two locations' on-hand-minus-
// reserved-minus-quarantined availability (same figure as the Inventory
// page's Adjust/Transfer actions, see computeAvailability) — neither is an
// editable form field (the Edit form's Inventory tab explicitly says stock
// is managed from the Inventory page instead), but both are things the table
// never shows and were specifically asked for alongside the form fields.
// Exported as its own constant so the header always matches the order values
// are pushed in buildProductCsv below.
const CSV_COLUMNS = [
  // General
  "Product Name",
  "URL slug",
  "Product ID",
  "Status",
  "Description",
  "Image URLs",
  "Video URLs",
  // Inventory
  "Brand",
  "Supplier",
  "Purchase Price (USD)",
  "Original Price (USD)",
  "Sale Price (USD)",
  "Tax (%)",
  "Showroom Stock",
  "Warehouse Stock",
  // Category
  "Category",
  // Attributes
  "Item Name",
  "Color",
  "Material",
  "Dimensions",
  // Linked Products
  "Linked Products",
  // Warranty
  "Is Warrantied",
  "Warranty Note",
];

function csvEscape(value) {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

// Stock is tracked per variant/location (see computeAvailability in
// catalog.routes.js), but a variant can have multiple stock rows at the same
// location in principle — summed per type here so "Showroom Stock" always
// means the total availableToSell across every SHOWROOM location on this
// variant, not just the first row found.
function stockByLocationType(variant, locationType) {
  return (variant.availability?.byLocation ?? [])
    .filter((l) => l.locationType === locationType)
    .reduce((sum, l) => sum + l.availableToSell, 0);
}

function buildProductCsv(products, { includeCost }) {
  const lines = [CSV_COLUMNS.map(csvEscape).join(",")];
  for (const product of products) {
    const allCategories = [
      ...(product.category ? [product.category.name] : []),
      ...(product.categories ?? []).map((c) => c.name),
    ].join("; ");
    const imageUrls = (product.images ?? []).map((img) => img.url).join(" | ");
    const videoUrls = (product.videos ?? []).map((v) => v.url).join(" | ");
    const linkedProductNames = (product.linkedProducts ?? []).map((p) => p.name).join("; ");
    for (const variant of product.variants) {
      lines.push(
        [
          product.name,
          product.slug,
          variant.sku,
          product.status,
          product.description,
          imageUrls,
          videoUrls,
          product.brand,
          product.supplier?.name,
          includeCost && variant.costCents != null ? variant.costCents / 100 : "",
          variant.compareAtCents != null ? variant.compareAtCents / 100 : "",
          (variant.priceCents ?? 0) / 100,
          variant.taxRatePercent,
          stockByLocationType(variant, "SHOWROOM"),
          stockByLocationType(variant, "WAREHOUSE"),
          allCategories,
          product.itemName,
          product.color,
          product.material,
          product.dimensions,
          linkedProductNames,
          product.isWarrantied ? "Yes" : "No",
          product.warrantyNote,
        ]
          .map(csvEscape)
          .join(",")
      );
    }
  }
  return lines.join("\r\n");
}

function downloadCsv(csv, filename) {
  const blob = new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function ProductsContent() {
  const [products, setProducts] = useState(null);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const requestIdRef = useRef(0);

  // Server-side search against GET /catalog/admin/products?q=... — this
  // endpoint already supported `q` (matching name OR any variant SKU) for
  // the Linked Products picker, but this page used to ignore it entirely
  // and download the full catalog (700+ products, every variant/image/
  // stock balance) on every visit just to filter it client-side in a
  // useMemo. Debounced + request-id guarded so a slow response to an
  // earlier keystroke can't land after and overwrite a newer one's results.
  useEffect(() => {
    const trimmed = search.trim();
    const requestId = ++requestIdRef.current;
    const timeout = setTimeout(() => {
      const params = new URLSearchParams();
      if (trimmed) {
        params.set("q", trimmed);
        params.set("limit", "200");
      }
      const query = params.toString();
      api
        .get(`/catalog/admin/products${query ? `?${query}` : ""}`)
        .then((data) => {
          if (requestId !== requestIdRef.current) return;
          setProducts(data.products);
          setError(null);
        })
        .catch((err) => {
          if (requestId !== requestIdRef.current) return;
          setError(err instanceof ApiClientError ? err.message : "Failed to load products.");
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    api
      .getCached("/catalog/categories")
      .then((data) => setCategories(data.categories))
      .catch(() => setCategories([]));
  }, []);

  const [dealsPending, setDealsPending] = useState(() => new Set());
  const [pendingDelete, setPendingDelete] = useState(null); // product awaiting confirmation
  const [deleteBlockers, setDeleteBlockers] = useState(null); // set once DELETE comes back 409 ("has history")
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const [exporting, setExporting] = useState(false);

  // Export always pulls a fresh, unfiltered copy of the catalog straight from
  // the API rather than reusing the `products` state above — that state can
  // be a server-side search result capped at 200 rows (see the search
  // useEffect), which would silently under-export. "Current Category" still
  // narrows by categoryId client-side afterward, the same way the on-screen
  // table does, so the exported rows always match what filtering logic
  // considers "in this category".
  async function handleExport(scope) {
    setExporting(true);
    setError(null);
    try {
      const data = await api.get("/catalog/admin/products");
      const all = data.products ?? [];
      const toExport =
        scope === "category" && categoryId
          ? all.filter((p) => p.category?.id === categoryId || p.categories.some((c) => c.id === categoryId))
          : all;
      const categoryName = categories.find((c) => c.id === categoryId)?.name;
      // yyyy-mm-dd (en-CA formats dates in that order) so filenames sort
      // chronologically wherever they land, same convention as the
      // PO/reports exports elsewhere in the admin app.
      const todayStamp = new Date().toLocaleDateString("en-CA");
      // Strips characters that are illegal in a Windows/macOS filename
      // (notably "/", which a category name could contain) without touching
      // spaces or casing — this is a display filename, not a URL slug.
      const scopeLabel = (scope === "category" && categoryName ? categoryName : "All").replace(/[\\/:*?"<>|]/g, "");
      const filename = `BigEds ${scopeLabel} ${todayStamp}.csv`;
      // costCents is only present on each variant at all when the signed-in
      // user holds catalog:cost:view (see GET /admin/products'
      // serializeProduct call) — checking the first variant we find here
      // instead of re-deriving the permission client-side keeps this in sync
      // with the server's own gate automatically.
      const includeCost = all.some((p) => p.variants.some((v) => v.costCents !== undefined));
      downloadCsv(buildProductCsv(toExport, { includeCost }), filename);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to export products.");
    } finally {
      setExporting(false);
    }
  }

  async function toggleDeal(product, nextValue) {
    setDealsPending((prev) => new Set(prev).add(product.id));
    try {
      await api.patch(`/catalog/products/${product.id}`, { isDeal: nextValue });
      setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, isDeal: nextValue } : p)));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to update deal status.");
    } finally {
      setDealsPending((prev) => {
        const next = new Set(prev);
        next.delete(product.id);
        return next;
      });
    }
  }

  function closeDeleteDialog() {
    if (deleting) return;
    setPendingDelete(null);
    setDeleteBlockers(null);
    setDeleteError(null);
  }

  // Tries a real permanent delete first. If the product has stock, order,
  // reservation, transfer, or purchase-order history anywhere across its
  // variants, the API refuses with 409 and the blocker counts — shown here so
  // staff can fall back to Archive instead, rather than hitting a dead end.
  async function confirmDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/catalog/products/${pendingDelete.id}`);
      setProducts((prev) => prev.filter((p) => p.id !== pendingDelete.id));
      setPendingDelete(null);
      setDeleteBlockers(null);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        setDeleteBlockers(err.details ?? {});
      } else if (err instanceof ApiClientError && err.status === 404) {
        // Already gone (e.g. another admin deleted it): drop the stale row.
        setProducts((prev) => prev.filter((p) => p.id !== pendingDelete.id));
        setPendingDelete(null);
      } else {
        setDeleteError(err instanceof ApiClientError ? err.message : "Failed to delete the product.");
      }
    } finally {
      setDeleting(false);
    }
  }

  async function confirmArchive() {
    setDeleting(true);
    setDeleteError(null);
    try {
      const { product } = await api.patch(`/catalog/products/${pendingDelete.id}/archive`, {});
      setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, status: product.status } : p)));
      setPendingDelete(null);
      setDeleteBlockers(null);
    } catch (err) {
      setDeleteError(err instanceof ApiClientError ? err.message : "Failed to archive the product.");
    } finally {
      setDeleting(false);
    }
  }

  const rows = useMemo(() => {
    const allRows = (products ?? []).flatMap((product) =>
      product.variants.map((variant) => ({
        id: variant.id,
        product,
        variant,
      }))
    );

    // Search is now server-side (GET /catalog/admin/products?q=...) — this
    // only applies the category filter on top of whatever the server
    // already returned for the current search text.
    if (!categoryId) return allRows;
    return allRows.filter(
      (r) => r.product.category?.id === categoryId || r.product.categories.some((c) => c.id === categoryId)
    );
  }, [products, categoryId]);

  const columns = [
    {
      key: "reviews",
      header: "",
      render: (r) =>
        // Reviews is a product-level action, but rows are per-variant — only
        // render it once, on that product's first variant row, so a
        // multi-variant product doesn't show it N times (same convention
        // Edit/Delete in the actions column already follow).
        r.product.variants[0]?.id === r.variant.id ? (
          <Link
            href={`/products/${r.product.id}?tab=reviews`}
            aria-label={`View reviews for ${r.product.name}`}
            title="Reviews"
            className="relative inline-flex rounded-lg p-1.5 text-brand-charcoal/50 transition-colors hover:bg-brand-cream hover:text-brand-charcoal focus-visible:outline-2 focus-visible:outline-brand-red"
          >
            <MessageSquare className="size-4" aria-hidden="true" />
            {r.product.pendingReviewCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex size-3.5 items-center justify-center rounded-full bg-brand-red text-[8px] font-bold text-white">
                {r.product.pendingReviewCount > 9 ? "9+" : r.product.pendingReviewCount}
              </span>
            )}
          </Link>
        ) : null,
    },
    { key: "sku", header: "Product ID", render: (r) => r.variant.sku },
    {
      key: "name",
      header: "Product",
      render: (r) => (
        <div className="flex items-center gap-1.5">
          {/* Leading alert — only ever set on a product's FIRST variant row
              (see pendingReviewCount on serializeProduct, GET
              /admin/products), same one-row-per-product convention the
              delete button below already follows, so a multi-variant
              product doesn't show the icon on every one of its rows. */}
          {r.product.pendingReviewCount > 0 && (
            <AlertTriangle
              className="size-4 shrink-0 text-brand-gold-dark"
              aria-label={`${r.product.pendingReviewCount} review(s) need moderation`}
            />
          )}
          <span>{r.product.name}</span>
        </div>
      ),
    },
    { key: "category", header: "Category", render: (r) => r.product.displayCategory?.name ?? "—" },
    {
      key: "price",
      header: "Sale Price",
      render: (r) => (
        <div className="flex items-baseline gap-1.5">
          <span>{formatCentsAsCurrency(r.variant.priceCents)}</span>
          {r.variant.compareAtCents && (
            <span className="text-xs text-brand-charcoal/40 line-through">
              {formatCentsAsCurrency(r.variant.compareAtCents)}
            </span>
          )}
        </div>
      ),
    },
    {
      key: "stock",
      header: "Available",
      render: (r) => r.variant.availability.totalAvailable,
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <Badge tone={STATUS_TONE[r.product.status]}>{r.product.status}</Badge>,
    },
    {
      key: "deals",
      header: "Deals",
      render: (r) => (
        <input
          type="checkbox"
          checked={Boolean(r.product.isDeal)}
          disabled={dealsPending.has(r.product.id)}
          onChange={(e) => toggleDeal(r.product, e.target.checked)}
          aria-label={`Show ${r.product.name} on the Deals page`}
          className="size-4 rounded border-black/30 text-brand-red focus:ring-brand-red disabled:opacity-50"
        />
      ),
    },
    {
      key: "actions",
      header: "",
      render: (r) => (
        <div className="flex items-center justify-end gap-3">
          <Link href={`/products/${r.product.id}`} className="font-semibold text-brand-red hover:text-brand-red-dark">
            Edit
          </Link>
          {/* Delete is a product-level action — only render it once, on that
              product's first variant row, so a multi-variant product doesn't
              show the button N times. */}
          {r.product.variants[0]?.id === r.variant.id && (
            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setDeleteBlockers(null);
                setPendingDelete(r.product);
              }}
              aria-label={`Delete ${r.product.name}`}
              title="Delete product"
              className="rounded-lg p-1.5 text-brand-charcoal/50 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-brand-red"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Products"
        subtitle="Catalog, variants, and pricing"
        action={
          <div className="flex items-center gap-2">
            <Link
              href="/products/import"
              className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-4 py-2 text-sm font-semibold text-brand-charcoal hover:bg-gray-50"
            >
              <Upload className="size-4" aria-hidden="true" />
              Bulk Import
            </Link>
            <Link
              href="/products/new"
              className="inline-flex items-center gap-2 rounded-full bg-brand-red px-4 py-2 text-sm font-semibold text-white hover:bg-brand-red-dark"
            >
              <PlusCircle className="size-4" aria-hidden="true" />
              New Product
            </Link>
          </div>
        }
      />

      {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-brand-charcoal/40"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Product ID or name"
              aria-label="Search products by Product ID or name"
              className="w-full rounded-lg border border-black/15 py-2 pl-9 pr-3 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
            />
          </div>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            aria-label="Filter by category"
            className="rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red sm:w-56"
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" icon={Download} onClick={() => handleExport("all")} disabled={exporting}>
            {exporting ? "Exporting…" : "Export All (CSV)"}
          </Button>
          {categoryId && (
            <Button
              variant="outline"
              size="sm"
              icon={Download}
              onClick={() => handleExport("category")}
              disabled={exporting}
            >
              Export Category (CSV)
            </Button>
          )}
        </div>
      </div>

      {search.trim() && products !== null && products.length >= 200 && (
        <p className="mb-3 text-xs font-medium text-brand-charcoal/50">
          Showing the first 200 matches — add more detail to your search to narrow it down further.
        </p>
      )}

      <DataTable
        columns={columns}
        stickyScrollbar
        rows={products === null ? null : rows}
        emptyMessage={
          products !== null && products.length > 0
            ? "No products match your search or filter."
            : "No products yet. Create your first product to get started."
        }
      />

      <Modal open={Boolean(pendingDelete)} onClose={closeDeleteDialog} title="Delete product?">
        {pendingDelete && (
          <div className="flex flex-col gap-4">
            {deleteBlockers ? (
              <>
                <p className="text-sm text-brand-charcoal">
                  <span className="font-semibold">{pendingDelete.name}</span> has stock, order, reservation,
                  transfer, or purchase-order history, so it can&apos;t be permanently deleted — that history has to
                  stay intact.
                </p>
                <ul className="list-disc space-y-1 pl-5 text-sm text-brand-charcoal/70">
                  {deleteBlockers.stockMovementCount > 0 && <li>{deleteBlockers.stockMovementCount} stock movement(s)</li>}
                  {deleteBlockers.orderLineCount > 0 && <li>{deleteBlockers.orderLineCount} order line(s)</li>}
                  {deleteBlockers.reservationCount > 0 && <li>{deleteBlockers.reservationCount} reservation(s)</li>}
                  {deleteBlockers.transferCount > 0 && <li>{deleteBlockers.transferCount} transfer(s)</li>}
                  {deleteBlockers.poLineCount > 0 && <li>{deleteBlockers.poLineCount} purchase order line(s)</li>}
                </ul>
                <p className="text-sm text-brand-charcoal">
                  You can archive it instead — it&apos;s removed from the storefront immediately, and every bit of
                  that history stays intact.
                </p>

                {deleteError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{deleteError}</p>}

                <div className="flex gap-3">
                  <Button onClick={confirmArchive} disabled={deleting}>
                    {deleting ? "Archiving…" : "Archive Instead"}
                  </Button>
                  <Button variant="outline" onClick={closeDeleteDialog} disabled={deleting}>
                    Cancel
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-brand-charcoal">
                  <span className="font-semibold">{pendingDelete.name}</span> will be permanently deleted from the
                  database, including all of its variants. This can&apos;t be undone.
                </p>
                <p className="text-sm text-brand-charcoal/70">
                  If it has any stock, order, reservation, transfer, or purchase-order history, this will be blocked
                  and you&apos;ll be offered to archive it instead — archiving removes it from the storefront without
                  deleting anything.
                </p>

                {deleteError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{deleteError}</p>}

                <div className="flex gap-3">
                  <Button icon={Trash2} onClick={confirmDelete} disabled={deleting}>
                    {deleting ? "Deleting…" : "Delete Permanently"}
                  </Button>
                  <Button variant="outline" onClick={closeDeleteDialog} disabled={deleting}>
                    Cancel
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <RequireAuth permission="catalog:read">
      <ProductsContent />
    </RequireAuth>
  );
}
