"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import RequireAuth from "@/components/layout/RequireAuth";
import PageHeader from "@/components/ui/PageHeader";
import DataTable from "@/components/ui/DataTable";
import Button from "@/components/ui/Button";
import { api, ApiClientError } from "@/lib/api/client";
import { useAuth } from "@/lib/hooks/useAuth";

function lineLabel(b) {
  return `${b.variant.sku} — ${b.variant.product?.name ?? b.variant.name}`;
}

function BackordersContent() {
  const { hasPermission } = useAuth();
  const [backorders, setBackorders] = useState(null);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [actingOnId, setActingOnId] = useState(null);

  const load = useCallback(() => {
    api
      .get("/inventory/backorders")
      .then((data) => setBackorders(data.backorders))
      .catch((err) => setError(err instanceof ApiClientError ? err.message : "Failed to load backorders."));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCancel(id) {
    setActionError(null);
    setActingOnId(id);
    try {
      await api.post(`/inventory/backorders/${id}/cancel`);
      load();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : "Failed to cancel backorder.");
    } finally {
      setActingOnId(null);
    }
  }

  const columns = [
    { key: "sku", header: "Product ID / Product", render: lineLabel },
    { key: "location", header: "Location", render: (b) => b.location.name },
    { key: "quantity", header: "Qty Owed" },
    {
      key: "order",
      header: "Order",
      render: (b) => (
        <Link href={`/orders/${b.orderId}`} className="font-semibold text-brand-red hover:text-brand-red-dark">
          {b.order.orderNumber}
        </Link>
      ),
    },
    { key: "createdAt", header: "Waiting since", render: (b) => new Date(b.createdAt).toLocaleDateString() },
    ...(hasPermission("inventory:adjust")
      ? [
          {
            key: "actions",
            header: "",
            render: (b) => (
              <Button size="sm" variant="outline" disabled={actingOnId === b.id} onClick={() => handleCancel(b.id)}>
                Cancel
              </Button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div>
      <PageHeader
        title="Backorders"
        subtitle="Customer orders still waiting on stock to arrive — closes automatically when the related PO is received"
      />

      {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {actionError && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{actionError}</p>}

      <DataTable columns={columns} rows={backorders} emptyMessage="No orders are currently waiting on stock." />
    </div>
  );
}

export default function BackordersPage() {
  return (
    <RequireAuth permission="inventory:read">
      <BackordersContent />
    </RequireAuth>
  );
}
