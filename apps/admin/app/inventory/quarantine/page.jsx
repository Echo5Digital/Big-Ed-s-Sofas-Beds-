"use client";

import { useCallback, useEffect, useState } from "react";
import RequireAuth from "@/components/layout/RequireAuth";
import PageHeader from "@/components/ui/PageHeader";
import DataTable from "@/components/ui/DataTable";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { api, ApiClientError } from "@/lib/api/client";
import { formatCentsAsCurrency } from "@/lib/formatCurrency";
import { useAuth } from "@/lib/hooks/useAuth";

const CONDITION_LABEL = {
  DAMAGED: "Damaged",
  QUARANTINED: "Quarantined",
  REQUIRES_INSPECTION: "Requires inspection",
};

const DISPOSITION_OPTIONS = [
  { value: "RETURN_TO_VENDOR", label: "Return to Vendor" },
  { value: "REPAIR", label: "Repair" },
  { value: "APPROVED_CLEARANCE_SALE", label: "Approved Clearance Sale" },
  { value: "WRITE_OFF", label: "Write-off" },
];

function lineLabel(line) {
  return `${line.variant.sku} — ${line.variant.product?.name ?? line.variant.name}`;
}

function ResolveModal({ open, onClose, line, onDone }) {
  if (!line) return null;
  return (
    <Modal open={open} onClose={onClose} title={`Resolve — ${lineLabel(line)}`}>
      <ResolveForm key={line.id} line={line} onClose={onClose} onDone={onDone} />
    </Modal>
  );
}

function ResolveForm({ line, onClose, onDone }) {
  const [disposition, setDisposition] = useState("");
  const [dispositionNotes, setDispositionNotes] = useState("");
  const [clearancePrice, setClearancePrice] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const data = await api.post(`/inventory/returns/disposition/${line.id}/resolve`, {
        disposition,
        dispositionNotes: dispositionNotes.trim() || undefined,
        clearancePriceCents:
          disposition === "APPROVED_CLEARANCE_SALE" ? Math.round(Number(clearancePrice) * 100) : undefined,
      });
      onDone(data.line);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to resolve this return line.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <p className="text-sm text-brand-charcoal/60">
        {line.quantity} unit{line.quantity === 1 ? "" : "s"} at {line.location?.name ?? "—"} —{" "}
        {CONDITION_LABEL[line.condition] ?? line.condition}
      </p>

      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-brand-charcoal">Disposition</label>
        <select
          required
          value={disposition}
          onChange={(e) => setDisposition(e.target.value)}
          className="rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
        >
          <option value="">Select an outcome</option>
          {DISPOSITION_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      {disposition === "APPROVED_CLEARANCE_SALE" && (
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-brand-charcoal">
            Clearance price (USD) — current price {formatCentsAsCurrency(line.variant.priceCents)}
          </label>
          <input
            type="number"
            min="0.01"
            step="0.01"
            required
            value={clearancePrice}
            onChange={(e) => setClearancePrice(e.target.value)}
            className="rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
          />
          <p className="text-xs text-amber-700">
            This releases the quantity to sellable stock and marks the price down for this product.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-brand-charcoal">Notes (optional)</label>
        <input
          value={dispositionNotes}
          onChange={(e) => setDispositionNotes(e.target.value)}
          className="rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
        />
      </div>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="flex gap-3">
        <Button type="submit" disabled={submitting || !disposition}>
          {submitting ? "Saving…" : "Resolve"}
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function QuarantineContent() {
  const { hasPermission } = useAuth();
  const [lines, setLines] = useState(null);
  const [error, setError] = useState(null);
  const [resolving, setResolving] = useState(null);

  const load = useCallback(() => {
    api
      .get("/inventory/returns/pending-disposition")
      .then((data) => setLines(data.lines))
      .catch((err) => setError(err instanceof ApiClientError ? err.message : "Failed to load quarantined returns."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const columns = [
    { key: "sku", header: "Product ID / Product", render: lineLabel },
    { key: "location", header: "Location", render: (l) => l.location?.name ?? "—" },
    { key: "quantity", header: "Qty" },
    {
      key: "condition",
      header: "Condition",
      render: (l) => <Badge tone="warning">{CONDITION_LABEL[l.condition] ?? l.condition}</Badge>,
    },
    {
      key: "receipt",
      header: "Return",
      render: (l) => l.returnTransaction?.receiptNumber ?? "—",
    },
    { key: "createdAt", header: "Returned", render: (l) => new Date(l.createdAt).toLocaleDateString() },
    ...(hasPermission("purchasing:approve")
      ? [
          {
            key: "actions",
            header: "",
            render: (l) => (
              <Button size="sm" onClick={() => setResolving(l)}>
                Resolve
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div>
      <PageHeader
        title="Quarantine"
        subtitle="Returned stock awaiting disposition — return to vendor, repair, clearance sale, or write-off"
      />

      {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <DataTable columns={columns} rows={lines} emptyMessage="Nothing is awaiting disposition." />

      <ResolveModal
        open={Boolean(resolving)}
        line={resolving}
        onClose={() => setResolving(null)}
        onDone={() => {
          setResolving(null);
          load();
        }}
      />
    </div>
  );
}

export default function QuarantinePage() {
  return (
    <RequireAuth permission="inventory:read">
      <QuarantineContent />
    </RequireAuth>
  );
}
