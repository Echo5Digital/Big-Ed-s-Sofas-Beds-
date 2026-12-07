"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import DataTable from "@/components/ui/DataTable";
import { api, ApiClientError } from "@/lib/api/client";

// A row "needs attention" if committing it as-is would either fail outright
// (errors — not fixable here, always counted) or silently leave Category/
// Supplier unset where the CSV named one staff presumably meant to use
// (unmapped). An unmapped field stops counting once staff have made an
// explicit choice for it via the "Use instead" dropdown — including
// deliberately choosing "Leave blank" — so a row doesn't stay stuck in the
// filtered view after it's actually been resolved. Shared by the filter
// toggle and the summary count so the two never drift apart.
function needsAttention(result, overrides) {
  if (result.errors.length > 0) return true;
  const override = overrides[result.rowIndex] ?? {};
  const categoryResolved = result.categoryUnmapped.length === 0 || "categoryId" in override;
  const supplierResolved = !result.supplierUnmapped || "supplierId" in override;
  return !categoryResolved || !supplierResolved;
}

// Step 2 of the Bulk Import wizard: sends the parsed rows to the preview
// endpoint (a pure dry-run — nothing is written yet), then lets staff fix any
// row whose Category/Supplier name didn't resolve to a real record before
// continuing to commit. A row is never auto-created for an unmapped name —
// staff either pick an existing one from the dropdown or leave it blank.
export default function BulkImportMapStep({
  rows,
  unknownHeaders,
  unsupportedHeaders,
  categories,
  suppliers,
  onBack,
  onCommitted,
}) {
  const [previewResults, setPreviewResults] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [overrides, setOverrides] = useState({}); // rowIndex -> { categoryId, supplierId }
  const [committing, setCommitting] = useState(false);
  const [showOnlyAttention, setShowOnlyAttention] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .post("/catalog/admin/products/bulk-import/preview", { rows })
      .then((data) => {
        if (cancelled) return;
        setPreviewResults(data.results);
        // Jump straight to the filtered view when something needs fixing —
        // scrolling through hundreds of already-valid rows to find the
        // handful that matter is the exact friction this toggle exists to
        // remove, so default to showing them when there's a reason to.
        if (data.results.some((r) => needsAttention(r, {}))) setShowOnlyAttention(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiClientError ? err.message : "Failed to preview this file.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [rows]);

  const rowByIndex = useMemo(() => new Map(rows.map((r) => [r.rowIndex, r])), [rows]);

  const attentionCount = useMemo(() => {
    if (!previewResults) return 0;
    return previewResults.filter((r) => needsAttention(r, overrides)).length;
  }, [previewResults, overrides]);

  const errorCount = useMemo(() => {
    if (!previewResults) return 0;
    return previewResults.filter((r) => r.errors.length > 0).length;
  }, [previewResults]);

  const visibleResults = useMemo(() => {
    if (!previewResults) return [];
    return showOnlyAttention ? previewResults.filter((r) => needsAttention(r, overrides)) : previewResults;
  }, [previewResults, showOnlyAttention, overrides]);

  function setOverride(rowIndex, patch) {
    setOverrides((prev) => ({ ...prev, [rowIndex]: { ...prev[rowIndex], ...patch } }));
  }

  async function handleCommit() {
    setCommitting(true);
    setError(null);
    try {
      const commitRows = previewResults.map((result) => {
        const row = rowByIndex.get(result.rowIndex);
        const override = overrides[result.rowIndex] ?? {};
        return {
          ...row,
          categoryId: "categoryId" in override ? override.categoryId : result.categoryId,
          supplierId: "supplierId" in override ? override.supplierId : result.supplierId,
        };
      });
      const data = await api.post("/catalog/admin/products/bulk-import/commit", { rows: commitRows });
      onCommitted(data.results);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to import these products.");
    } finally {
      setCommitting(false);
    }
  }

  // A labeled select, not a bare dropdown under a line of small text — the
  // amber "not found" box makes the row's problem legible at a glance even
  // when scanning quickly, and the select's own label removes the need to
  // infer from context which field it fixes. Once staff have made an
  // explicit choice (resolved=true — see needsAttention), it switches to a
  // calmer, neutral style showing what was chosen instead of repeating the
  // "not found" warning for a row that's no longer actually a problem;
  // the select stays editable either way, so a choice can still be changed.
  function unmappedFixControl({ label, unmappedText, value, resolved, onChange, options }) {
    return (
      <div
        className={`flex flex-col gap-1.5 rounded-lg border p-2 ${
          resolved ? "border-black/10 bg-gray-50" : "border-amber-200 bg-amber-50"
        }`}
      >
        <div className="flex items-center gap-1.5">
          {resolved ? (
            <CheckCircle2 className="size-3.5 shrink-0 text-green-600" aria-hidden="true" />
          ) : (
            <AlertTriangle className="size-3.5 shrink-0 text-amber-600" aria-hidden="true" />
          )}
          <span className={`text-xs font-semibold ${resolved ? "text-brand-charcoal/60" : "text-amber-800"}`}>
            &ldquo;{unmappedText}&rdquo; {resolved ? "resolved" : "not found"}
          </span>
        </div>
        <label className="flex flex-col gap-0.5">
          <span className="text-[11px] font-medium text-brand-charcoal/60">Use instead:</span>
          <select
            value={value ?? ""}
            onChange={onChange}
            aria-label={label}
            className="rounded-lg border border-black/15 bg-white px-2 py-1 text-xs focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
          >
            <option value="">Leave blank</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </label>
      </div>
    );
  }

  const columns = [
    { key: "sku", header: "Product ID", render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
    { key: "name", header: "Product Name", render: (r) => r.name },
    {
      key: "match",
      header: "Action",
      render: (r) =>
        r.match === "update" ? (
          <Badge tone="info">Update{r.existingProductName ? ` — ${r.existingProductName}` : ""}</Badge>
        ) : (
          <Badge tone="success">Create new</Badge>
        ),
    },
    {
      key: "category",
      header: "Category",
      render: (r) => {
        if (r.categoryUnmapped.length === 0) return r.categoryId ? categoryName(categories, r.categoryId) : "—";
        return unmappedFixControl({
          label: `Category for ${r.sku}`,
          unmappedText: r.categoryUnmapped.join("; "),
          value: overrides[r.rowIndex]?.categoryId,
          resolved: "categoryId" in (overrides[r.rowIndex] ?? {}),
          onChange: (e) => setOverride(r.rowIndex, { categoryId: e.target.value || null }),
          options: categories,
        });
      },
    },
    {
      key: "supplier",
      header: "Supplier",
      render: (r) => {
        if (!r.supplierUnmapped) return r.supplierId ? supplierName(suppliers, r.supplierId) : "—";
        return unmappedFixControl({
          label: `Supplier for ${r.sku}`,
          unmappedText: r.supplierUnmapped,
          value: overrides[r.rowIndex]?.supplierId,
          resolved: "supplierId" in (overrides[r.rowIndex] ?? {}),
          onChange: (e) => setOverride(r.rowIndex, { supplierId: e.target.value || null }),
          options: suppliers,
        });
      },
    },
    {
      key: "errors",
      header: "Errors",
      render: (r) =>
        r.errors.length > 0 ? (
          <span className="text-xs font-medium text-red-700">{r.errors.join(" ")}</span>
        ) : (
          <span className="flex items-center gap-1 text-xs text-green-700">
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            OK
          </span>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {unsupportedHeaders?.length > 0 && (
        <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">
          {unsupportedHeaders.join(", ")} {unsupportedHeaders.length === 1 ? "isn't" : "aren't"} set by bulk import —
          manage it from each product&rsquo;s edit page instead. Everything else in this file will still be
          imported normally.
        </p>
      )}

      {unknownHeaders.length > 0 && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          These columns weren&rsquo;t recognized and were ignored: {unknownHeaders.join(", ")}
        </p>
      )}

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {loading ? (
        <Card className="py-12 text-center text-sm text-brand-charcoal/60">Checking {rows.length} row(s)…</Card>
      ) : (
        <>
          <Card className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {attentionCount === 0 ? (
                <CheckCircle2 className="size-5 shrink-0 text-green-600" aria-hidden="true" />
              ) : (
                <AlertTriangle className="size-5 shrink-0 text-amber-600" aria-hidden="true" />
              )}
              <p className="text-sm text-brand-charcoal">
                {rows.length} row(s) read.{" "}
                {attentionCount > 0
                  ? `${attentionCount} row(s) need attention${errorCount > 0 ? ` (${errorCount} will be skipped)` : ""}.`
                  : "All rows look valid."}
              </p>
            </div>
            {attentionCount > 0 && (
              <label className="flex items-center gap-2 text-sm text-brand-charcoal">
                <input
                  type="checkbox"
                  checked={showOnlyAttention}
                  onChange={(e) => setShowOnlyAttention(e.target.checked)}
                  className="size-4 rounded border-black/30 text-brand-red focus:ring-brand-red"
                />
                Show only rows that need attention
              </label>
            )}
          </Card>

          <DataTable
            columns={columns}
            rows={visibleResults}
            rowClassName={(r) => (needsAttention(r, overrides) ? "bg-amber-50/60 hover:bg-amber-50" : undefined)}
            stickyScrollbar
            emptyMessage="No rows need attention."
          />
        </>
      )}

      <div className="flex gap-3">
        <Button type="button" onClick={handleCommit} disabled={loading || committing || !previewResults}>
          {committing ? "Importing…" : "Next: Import Products"}
        </Button>
        <Button type="button" variant="outline" onClick={onBack} disabled={committing}>
          Back
        </Button>
      </div>
    </div>
  );
}

function categoryName(categories, id) {
  return categories.find((c) => c.id === id)?.name ?? "—";
}

function supplierName(suppliers, id) {
  return suppliers.find((s) => s.id === id)?.name ?? "—";
}
