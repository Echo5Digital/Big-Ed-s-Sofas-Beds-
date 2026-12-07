// Parses a CSV file for the Products "Bulk Import" wizard and maps its
// columns onto the same row shape POST /catalog/admin/products/bulk-import/
// preview and /commit expect (bulkImportRowSchema in packages/validation).
// Header-driven (matched by column NAME, not position) so a file exported by
// apps/admin/app/products/page.jsx's buildProductCsv — or a hand-edited copy
// with columns reordered or a few extras/missing — still maps correctly, as
// long as the column names match. "Linked Products" is read from the header
// but intentionally has no mapped field below: linking is a separate,
// deliberate admin action (ProductLink is a symmetric graph maintained by
// syncProductLinksAsGroup) and isn't part of this bulk import's scope.

// Minimal RFC 4180 CSV parser: handles quoted fields, embedded commas/
// newlines, and "" as an escaped quote — the same rules
// apps/admin/app/products/page.jsx's csvEscape applies on export, in
// reverse. Deliberately hand-rolled (no new dependency) since the format
// needed is small and fully round-trips this app's own export.
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  // Strip a leading UTF-8 BOM — buildProductCsv's downloadCsv prepends one
  // for Excel's benefit, so a round-tripped export would otherwise leave it
  // stuck in the first header cell's name.
  const clean = text.replace(/^﻿/, "");

  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];
    if (inQuotes) {
      if (char === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && clean[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0] === ""));
}

// Column header (as it appears in row 0) -> bulkImportRowSchema field name.
// Only columns this import actually understands are listed — anything else
// in the file (Linked Products, a stray extra column) is read but dropped.
const HEADER_FIELD_MAP = {
  "Product Name": "name",
  "URL slug": "slug",
  "Product ID": "sku",
  Status: "status",
  Description: "description",
  "Image URLs": "imageUrls",
  "Video URLs": "videoUrls",
  Brand: "brand",
  Supplier: "supplierName",
  "Purchase Price (USD)": "purchasePriceUsd",
  "Original Price (USD)": "compareAtPriceUsd",
  "Sale Price (USD)": "salePriceUsd",
  "Tax (%)": "taxRatePercent",
  "Showroom Stock": "showroomStock",
  "Warehouse Stock": "warehouseStock",
  Category: "categoryNames",
  "Item Name": "itemName",
  Color: "color",
  Material: "material",
  Dimensions: "dimensions",
  "Is Warrantied": "isWarrantied",
  "Warranty Note": "warrantyNote",
};

// Present in the export (and so expected to show up on a round-tripped
// file) but deliberately NOT handled by bulk import: a product link isn't a
// plain field — it's a symmetric graph edge between two independently-
// sellable products, maintained by syncProductLinksAsGroup's clique
// semantics (linking A to B must also link B to A, and merging two existing
// groups is non-trivial). That's a separate, deliberate admin action, not
// something to set up implicitly as a side effect of a CSV row. Reported to
// staff as a neutral, expected notice — NOT alongside a genuinely
// unrecognized header (a typo'd column name, which IS worth flagging as a
// possible mistake).
const KNOWN_UNSUPPORTED_HEADERS = new Set(["Linked Products"]);

// bulkImportRowSchema expects numeric columns to be coercible (blank -> left
// out entirely, not "" — z.coerce.number() on an empty string produces NaN,
// not "missing") and isWarrantied as a real boolean.
const NUMERIC_FIELDS = new Set([
  "purchasePriceUsd",
  "compareAtPriceUsd",
  "salePriceUsd",
  "taxRatePercent",
  "showroomStock",
  "warehouseStock",
]);

function coerceCell(field, raw) {
  const trimmed = raw.trim();
  if (field === "isWarrantied") return /^(yes|true|1)$/i.test(trimmed);
  if (NUMERIC_FIELDS.has(field)) {
    if (trimmed === "") return undefined;
    const num = Number(trimmed);
    return Number.isNaN(num) ? trimmed : num; // leave bad numeric text as-is so zod reports it, rather than silently dropping the column
  }
  return trimmed === "" ? undefined : trimmed;
}

// Returns { rows, unknownHeaders, unsupportedHeaders } — rows are ready to
// POST to the preview endpoint (rowIndex is 1-based and matches the row's
// position in the original file, for error messages). unsupportedHeaders
// are columns bulk import KNOWS about but intentionally doesn't act on
// (currently just "Linked Products") — expected, not a mistake.
// unknownHeaders are everything else the map doesn't recognize at all (a
// typo'd header, a stray extra column) — worth flagging as possibly wrong.
function parseProductImportCsv(text) {
  const table = parseCsv(text);
  if (table.length === 0) return { rows: [], unknownHeaders: [], unsupportedHeaders: [] };

  const [headerRow, ...dataRows] = table;
  const headers = headerRow.map((h) => h.trim());
  const unrecognized = headers.filter((h) => h && !HEADER_FIELD_MAP[h]);
  const unsupportedHeaders = unrecognized.filter((h) => KNOWN_UNSUPPORTED_HEADERS.has(h));
  const unknownHeaders = unrecognized.filter((h) => !KNOWN_UNSUPPORTED_HEADERS.has(h));

  const rows = dataRows
    .filter((cells) => cells.some((c) => c.trim() !== ""))
    .map((cells, index) => {
      const row = { rowIndex: index + 1 };
      headers.forEach((header, col) => {
        const field = HEADER_FIELD_MAP[header];
        if (!field) return;
        const value = coerceCell(field, cells[col] ?? "");
        if (value !== undefined) row[field] = value;
      });
      return row;
    });

  return { rows, unknownHeaders, unsupportedHeaders };
}

export { parseProductImportCsv };
