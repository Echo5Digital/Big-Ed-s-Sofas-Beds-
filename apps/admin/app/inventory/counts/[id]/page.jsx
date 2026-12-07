"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import RequireAuth from "@/components/layout/RequireAuth";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import DataTable from "@/components/ui/DataTable";
import { api, ApiClientError } from "@/lib/api/client";
import { useAuth } from "@/lib/hooks/useAuth";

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

function lineLabel(line) {
  return line.variant ? `${line.variant.sku} — ${line.variant.product?.name ?? line.variant.name}` : line.variantId;
}

function CountDetailContent() {
  const { id } = useParams();
  const { hasPermission } = useAuth();
  const [count, setCount] = useState(null);
  const [error, setError] = useState(null);
  const [countedQtys, setCountedQtys] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [deciding, setDeciding] = useState(false);
  const [decideError, setDecideError] = useState(null);

  const load = useCallback(() => {
    api
      .get(`/inventory/counts/${id}`)
      .then((data) => setCount(data.count))
      .catch((err) => setError(err instanceof ApiClientError ? err.message : "Failed to load count."));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmitCount(e) {
    e.preventDefault();
    setSubmitError(null);
    const lines = count.lines
      .filter((l) => countedQtys[l.id] !== undefined && countedQtys[l.id] !== "")
      .map((l) => ({ lineId: l.id, countedQty: Number(countedQtys[l.id]) }));

    if (lines.length === 0) {
      setSubmitError("Enter a counted quantity for at least one line.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await api.post(`/inventory/counts/${id}/submit`, { lines });
      setCount(data.count);
    } catch (err) {
      setSubmitError(err instanceof ApiClientError ? err.message : "Failed to submit count.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDecide(approve) {
    setDecideError(null);
    if (!approve && !rejectionReason.trim()) {
      setDecideError("A rejection reason is required.");
      return;
    }
    setDeciding(true);
    try {
      const data = await api.post(`/inventory/counts/${id}/approve`, {
        approve,
        rejectionReason: approve ? undefined : rejectionReason.trim(),
      });
      setCount(data.count);
      setRejectionReason("");
    } catch (err) {
      setDecideError(err instanceof ApiClientError ? err.message : "Failed to record the decision.");
    } finally {
      setDeciding(false);
    }
  }

  if (error) {
    return <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>;
  }
  if (!count) {
    return <p className="text-sm text-brand-charcoal/50">Loading…</p>;
  }

  const isOpen = count.status === "OPEN";
  const isPendingApproval = count.status === "PENDING_APPROVAL";

  const columns = [
    { key: "sku", header: "Product ID / Product", render: lineLabel },
    { key: "expectedQty", header: "System Qty" },
    ...(isOpen
      ? [
          {
            key: "countedQty",
            header: "Counted Qty",
            render: (l) => (
              <input
                type="number"
                min="0"
                value={countedQtys[l.id] ?? l.countedQty ?? ""}
                onChange={(e) => setCountedQtys((prev) => ({ ...prev, [l.id]: e.target.value }))}
                className="w-24 rounded-lg border border-black/15 px-2.5 py-1.5 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
              />
            ),
          },
        ]
      : [
          { key: "countedQty", header: "Counted Qty", render: (l) => l.countedQty ?? "—" },
          {
            key: "discrepancy",
            header: "Discrepancy",
            render: (l) =>
              l.discrepancy == null ? (
                "—"
              ) : (
                <Badge tone={l.discrepancy === 0 ? "success" : l.discrepancy > 0 ? "info" : "danger"}>
                  {l.discrepancy > 0 ? `+${l.discrepancy}` : l.discrepancy}
                </Badge>
              ),
          },
        ]),
  ];

  return (
    <div>
      <PageHeader
        title={`Count — ${count.location.name}`}
        subtitle={count.notes || undefined}
        action={<Badge tone={STATUS_TONE[count.status]}>{STATUS_LABEL[count.status]}</Badge>}
      />

      {count.rejectionReason && count.status === "OPEN" && (
        <Card className="mb-4 border-amber-200 bg-amber-50">
          <p className="text-sm text-amber-800">
            <span className="font-semibold">Previously rejected:</span> {count.rejectionReason}
          </p>
        </Card>
      )}

      <DataTable columns={columns} rows={count.lines} />

      {isOpen && hasPermission("inventory:adjust") && (
        <form onSubmit={handleSubmitCount} className="mt-4 flex flex-col gap-3">
          {submitError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{submitError}</p>}
          <div className="flex gap-3">
            <Button type="submit" disabled={submitting}>
              {submitting ? "Submitting…" : "Submit for Approval"}
            </Button>
          </div>
        </form>
      )}

      {isPendingApproval && (
        <Card className="mt-4 flex flex-col gap-3">
          <p className="text-sm text-brand-charcoal/70">
            Submitted by {count.submittedBy ? `${count.submittedBy.firstName} ${count.submittedBy.lastName}` : "—"} on{" "}
            {count.submittedAt ? new Date(count.submittedAt).toLocaleString() : "—"}
          </p>
          {hasPermission("purchasing:approve") ? (
            <>
              <div className="flex flex-col gap-1.5 sm:max-w-md">
                <label className="text-sm font-medium text-brand-charcoal">Rejection reason (required to reject)</label>
                <input
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g. recount needed, data entry looks off"
                  className="rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
                />
              </div>
              {decideError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{decideError}</p>}
              <div className="flex gap-3">
                <Button onClick={() => handleDecide(true)} disabled={deciding}>
                  {deciding ? "Applying…" : "Approve & Apply Adjustments"}
                </Button>
                <Button variant="outline" onClick={() => handleDecide(false)} disabled={deciding}>
                  Reject
                </Button>
              </div>
            </>
          ) : (
            <p className="text-sm text-brand-charcoal/60">Awaiting manager approval before adjustments are applied.</p>
          )}
        </Card>
      )}

      {count.status === "COMPLETED" && (
        <p className="mt-4 text-sm text-brand-charcoal/60">
          Approved by {count.approvedBy ? `${count.approvedBy.firstName} ${count.approvedBy.lastName}` : "—"} on{" "}
          {count.approvedAt ? new Date(count.approvedAt).toLocaleString() : "—"}
        </p>
      )}
    </div>
  );
}

export default function CountDetailPage() {
  return (
    <RequireAuth permission="inventory:read">
      <CountDetailContent />
    </RequireAuth>
  );
}
