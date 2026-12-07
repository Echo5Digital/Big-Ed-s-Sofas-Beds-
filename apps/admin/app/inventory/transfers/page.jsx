"use client";

import { useCallback, useEffect, useState } from "react";
import RequireAuth from "@/components/layout/RequireAuth";
import PageHeader from "@/components/ui/PageHeader";
import DataTable from "@/components/ui/DataTable";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { api, ApiClientError } from "@/lib/api/client";
import { useAuth } from "@/lib/hooks/useAuth";

const STATUS_TONE = {
  PENDING: "default",
  IN_TRANSIT: "warning",
  COMPLETED: "success",
  CANCELED: "danger",
};

const STATUS_LABEL = {
  PENDING: "Pending",
  IN_TRANSIT: "In transit",
  COMPLETED: "Completed",
  CANCELED: "Canceled",
};

function lineLabel(t) {
  return `${t.variant.sku} — ${t.variant.product?.name ?? t.variant.name}`;
}

function TransfersContent() {
  const { hasPermission } = useAuth();
  const [tab, setTab] = useState("IN_TRANSIT");
  const [transfersByTab, setTransfersByTab] = useState({ IN_TRANSIT: null, COMPLETED: null });
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [actingOnId, setActingOnId] = useState(null);

  const load = useCallback(
    (targetTab = tab) => {
      api
        .get(`/inventory/transfers?status=${targetTab}`)
        .then((data) => setTransfersByTab((prev) => ({ ...prev, [targetTab]: data.transfers })))
        .catch((err) => setError(err instanceof ApiClientError ? err.message : "Failed to load transfers."));
    },
    [tab]
  );

  useEffect(() => {
    load(tab);
  }, [tab, load]);

  async function handleComplete(id) {
    setActionError(null);
    setActingOnId(id);
    try {
      await api.post(`/inventory/transfers/${id}/complete`);
      load();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Failed to complete transfer.");
    } finally {
      setActingOnId(null);
    }
  }

  async function handleCancel(id) {
    setActionError(null);
    setActingOnId(id);
    try {
      await api.post(`/inventory/transfers/${id}/cancel`);
      load();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Failed to cancel transfer.");
    } finally {
      setActingOnId(null);
    }
  }

  const transfers = transfersByTab[tab];

  const columns = [
    { key: "sku", header: "Product ID / Product", render: lineLabel },
    { key: "from", header: "From", render: (t) => t.fromLocation.name },
    { key: "to", header: "To", render: (t) => t.toLocation.name },
    { key: "quantity", header: "Qty" },
    { key: "status", header: "Status", render: (t) => <Badge tone={STATUS_TONE[t.status]}>{STATUS_LABEL[t.status]}</Badge> },
    { key: "createdAt", header: "Initiated", render: (t) => new Date(t.createdAt).toLocaleString() },
    ...(tab === "IN_TRANSIT" && hasPermission("inventory:adjust")
      ? [
          {
            key: "actions",
            header: "",
            render: (t) => (
              <div className="flex gap-2">
                <Button size="sm" disabled={actingOnId === t.id} onClick={() => handleComplete(t.id)}>
                  Mark Received
                </Button>
                <Button size="sm" variant="outline" disabled={actingOnId === t.id} onClick={() => handleCancel(t.id)}>
                  Cancel
                </Button>
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div>
      <PageHeader
        title="In-Transit Transfers"
        subtitle="Stock that has left its source location but hasn't yet arrived at its destination"
      />

      <div className="mb-4 inline-flex rounded-lg border border-black/15 p-0.5 text-sm font-medium">
        <button
          type="button"
          onClick={() => setTab("IN_TRANSIT")}
          className={`rounded-md px-3 py-1 transition-colors ${
            tab === "IN_TRANSIT" ? "bg-brand-red text-white" : "text-brand-charcoal hover:bg-black/5"
          }`}
        >
          In Transit
        </button>
        <button
          type="button"
          onClick={() => setTab("COMPLETED")}
          className={`rounded-md px-3 py-1 transition-colors ${
            tab === "COMPLETED" ? "bg-brand-red text-white" : "text-brand-charcoal hover:bg-black/5"
          }`}
        >
          Completed
        </button>
      </div>

      {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {actionError && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{actionError}</p>}

      <DataTable
        columns={columns}
        rows={transfers}
        emptyMessage={tab === "IN_TRANSIT" ? "No transfers currently in transit." : "No completed transfers yet."}
      />
    </div>
  );
}

export default function TransfersPage() {
  return (
    <RequireAuth permission="inventory:read">
      <TransfersContent />
    </RequireAuth>
  );
}
