"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PlusCircle, Search, Trash2 } from "lucide-react";
import RequireAuth from "@/components/layout/RequireAuth";
import PageHeader from "@/components/ui/PageHeader";
import DataTable from "@/components/ui/DataTable";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { api, ApiClientError } from "@/lib/api/client";

const STATUS_TONE = {
  OPEN: "default",
  PENDING_APPROVAL: "warning",
  COMPLETED: "success",
  CANCELED: "danger",
};

const STATUS_LABEL = {
  OPEN: "Open",
  PENDING_APPROVAL: "Pending approval",
  COMPLETED: "Completed",
  CANCELED: "Canceled",
};

function NewCountModal({ open, onClose, locations, onCreated }) {
  if (!open) return null;
  // Keyed by `open` toggling to true: a fresh mount each time the modal opens
  // gives every piece of state its initial value again, instead of a reset
  // effect that would call setState synchronously on open.
  return (
    <Modal open={open} onClose={onClose} title="New Cycle Count">
      <NewCountForm key={String(open)} locations={locations} onClose={onClose} onCreated={onCreated} />
    </Modal>
  );
}

function NewCountForm({ onClose, locations, onCreated }) {
  const [locationId, setLocationId] = useState("");
  const [notes, setNotes] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [results, setResults] = useState([]);
  const [lines, setLines] = useState([]);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    if (!locationId || !debouncedSearch) return;
    let cancelled = false;
    api
      .get(`/inventory/balances?locationId=${locationId}&q=${encodeURIComponent(debouncedSearch)}`)
      .then((data) => {
        if (!cancelled) setResults(data.balances);
      })
      .catch(() => {
        if (!cancelled) setResults([]);
      });
    return () => {
      cancelled = true;
    };
  }, [locationId, debouncedSearch]);

  // Clearing results lives in the places that actually cause "no results
  // should show" — typing a new search term or picking a line — rather than
  // as a synchronous setState branch inside the fetch effect above.
  function handleSearchChange(value) {
    setSearch(value);
    if (!value.trim()) setResults([]);
  }

  function addLine(balance) {
    if (lines.some((l) => l.variantId === balance.variantId)) return;
    setLines((prev) => [
      ...prev,
      { variantId: balance.variantId, sku: balance.sku, productName: balance.productName, expectedQty: balance.onHand },
    ]);
    setSearch("");
    setResults([]);
  }

  function removeLine(variantId) {
    setLines((prev) => prev.filter((l) => l.variantId !== variantId));
  }

  function updateExpectedQty(variantId, value) {
    setLines((prev) => prev.map((l) => (l.variantId === variantId ? { ...l, expectedQty: value } : l)));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    if (lines.length === 0) {
      setError("Add at least one Product ID to count.");
      return;
    }
    setSubmitting(true);
    try {
      const data = await api.post("/inventory/counts", {
        locationId,
        notes: notes.trim() || undefined,
        lines: lines.map((l) => ({ variantId: l.variantId, expectedQty: Number(l.expectedQty) || 0 })),
      });
      onCreated(data.count);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to create count.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-brand-charcoal">Location</label>
          <select
            required
            value={locationId}
            onChange={(e) => setLocationId(e.target.value)}
            className="rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
          >
            <option value="">Select a location</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>

        {locationId && (
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-brand-charcoal">Add Product IDs to count</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-brand-charcoal/40" aria-hidden="true" />
              <input
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search by Product ID or name"
                className="w-full rounded-lg border border-black/15 py-2 pl-9 pr-3 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
              />
            </div>
            {results.length > 0 && (
              <div className="flex flex-col gap-1 rounded-lg border border-black/10 p-1">
                {results.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => addLine(r)}
                    className="flex items-center justify-between rounded-md px-2.5 py-1.5 text-left text-sm hover:bg-gray-50"
                  >
                    <span>
                      <span className="font-semibold text-brand-charcoal">{r.sku}</span>{" "}
                      <span className="text-brand-charcoal/60">{r.productName}</span>
                    </span>
                    <span className="text-xs text-brand-charcoal/50">{r.onHand} on hand</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {lines.length > 0 && (
          <div className="flex flex-col gap-2">
            {lines.map((l) => (
              <div key={l.variantId} className="flex items-center gap-2 rounded-lg border border-black/10 p-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-brand-charcoal">{l.sku}</p>
                  <p className="truncate text-xs text-brand-charcoal/50">{l.productName}</p>
                </div>
                <div className="flex flex-col gap-0.5">
                  <label className="text-[10px] font-medium text-brand-charcoal/60">System qty</label>
                  <input
                    type="number"
                    min="0"
                    value={l.expectedQty}
                    onChange={(e) => updateExpectedQty(l.variantId, e.target.value)}
                    className="w-20 rounded-lg border border-black/15 px-2 py-1 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeLine(l.variantId)}
                  aria-label={`Remove ${l.sku}`}
                  className="rounded-full p-1.5 text-brand-charcoal/50 hover:bg-gray-50 hover:text-red-700"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-brand-charcoal">Notes (optional)</label>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
          />
        </div>

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <div className="flex gap-3">
          <Button type="submit" disabled={submitting}>
            {submitting ? "Creating…" : "Create Count"}
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>
  );
}

function CountsContent() {
  const router = useRouter();
  const [counts, setCounts] = useState(null);
  const [locations, setLocations] = useState([]);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    api
      .get("/inventory/counts")
      .then((data) => setCounts(data.counts))
      .catch((err) => setError(err instanceof ApiClientError ? err.message : "Failed to load counts."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api.getCached("/inventory/locations").then((data) => setLocations(data.locations)).catch(() => setLocations([]));
  }, []);

  const columns = [
    {
      key: "location",
      header: "Location",
      render: (r) => (
        <Link href={`/inventory/counts/${r.id}`} className="font-semibold text-brand-red hover:text-brand-red-dark">
          {r.location.name}
        </Link>
      ),
    },
    { key: "lineCount", header: "Product IDs", render: (r) => r.lines.length },
    {
      key: "status",
      header: "Status",
      render: (r) => <Badge tone={STATUS_TONE[r.status]}>{STATUS_LABEL[r.status]}</Badge>,
    },
    { key: "createdAt", header: "Created", render: (r) => new Date(r.createdAt).toLocaleDateString() },
  ];

  return (
    <div>
      <PageHeader
        title="Cycle Counts"
        subtitle="Count stock by Product ID/location, compare against system quantity, require manager approval for adjustments"
        action={
          <Button icon={PlusCircle} onClick={() => setCreating(true)}>
            New Count
          </Button>
        }
      />

      {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <DataTable
        columns={columns}
        rows={counts}
        rowHref={(r) => `/inventory/counts/${r.id}`}
        emptyMessage="No cycle counts yet."
      />

      <NewCountModal
        open={creating}
        onClose={() => setCreating(false)}
        locations={locations}
        onCreated={(count) => {
          setCreating(false);
          router.push(`/inventory/counts/${count.id}`);
        }}
      />
    </div>
  );
}

export default function CountsPage() {
  return (
    <RequireAuth permission="inventory:read">
      <CountsContent />
    </RequireAuth>
  );
}
