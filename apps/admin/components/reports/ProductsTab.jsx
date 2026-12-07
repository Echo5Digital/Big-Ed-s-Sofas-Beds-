"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { StatCard } from "@/components/ui/Card";
import Card from "@/components/ui/Card";
import { api, ApiClientError } from "@/lib/api/client";
import { formatCentsAsCurrency } from "@/lib/formatCurrency";

export default function ProductsTab({ range, date, month, onError }) {
  const [data, setData] = useState(null);
  const [inv, setInv] = useState(null);

  useEffect(() => {
    const query = range === "month" ? `month=${month}` : `date=${date}`;
    api
      .get(`/reports/products?${query}`)
      .then(setData)
      .catch((err) => onError(err instanceof ApiClientError ? err.message : "Failed to load product report."));
  }, [range, date, month, onError]);

  // Inventory status is a current snapshot, so it loads once and ignores the
  // date/month range.
  useEffect(() => {
    api
      .get("/reports/inventory-status")
      .then(setInv)
      .catch((err) => onError(err instanceof ApiClientError ? err.message : "Failed to load inventory status."));
  }, [onError]);

  return (
    <div>
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Products" value={data ? data.totalProducts : "—"} />
        <StatCard label="Variants (Product IDs)" value={data ? data.totalVariants : "—"} />
        <StatCard
          label="Items Low on Stock"
          value={data ? data.lowStockCount : "—"}
          hint="Current snapshot, not range-scoped"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-1 font-display text-base font-bold text-brand-charcoal">Most Sold</h2>
          <p className="mb-3 text-xs text-brand-charcoal/50">By quantity sold in this range</p>
          {!data ? (
            <p className="text-sm text-brand-charcoal/50">Loading…</p>
          ) : data.mostSold.length === 0 ? (
            <p className="text-sm text-brand-charcoal/50">No sales in this range.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-black/5">
              {data.mostSold.map((p) => (
                <li key={p.variantId} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-brand-charcoal">{p.name}</p>
                    <p className="font-mono text-xs text-brand-charcoal/45">{p.sku}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-semibold text-brand-charcoal">{p.quantity} sold</p>
                    <p className="text-xs text-brand-charcoal/50">{formatCentsAsCurrency(p.revenueCents)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-1 font-display text-base font-bold text-brand-charcoal">Most Reviewed</h2>
          <p className="mb-3 text-xs text-brand-charcoal/50">All-time review volume</p>
          {!data ? (
            <p className="text-sm text-brand-charcoal/50">Loading…</p>
          ) : data.mostReviewed.length === 0 ? (
            <p className="text-sm text-brand-charcoal/50">No reviews yet.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-black/5">
              {data.mostReviewed.map((p) => (
                <li key={p.productId} className="flex items-center justify-between gap-3 py-2.5">
                  <p className="min-w-0 truncate font-medium text-brand-charcoal">{p.name}</p>
                  <div className="shrink-0 text-right">
                    <p className="font-semibold text-brand-charcoal">{p.reviewCount} reviews</p>
                    <p className="text-xs text-brand-charcoal/50">{p.averageRating.toFixed(1)}★ avg</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <h2 className="mb-3 mt-8 font-display text-base font-bold text-brand-charcoal">Inventory Status</h2>
      <p className="-mt-2 mb-3 text-xs text-brand-charcoal/50">Current snapshot, not range-scoped</p>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <StatusCard
          title="Floor Hold"
          href="/inventory"
          section={inv?.floorHold}
          empty="Nothing on floor hold."
          renderRow={(r) => ({
            primary: r.sku,
            secondary: `${r.name} · ${r.location}`,
            right: `${r.quantity} held`,
          })}
        />
        <StatusCard
          title="Cycle Count"
          href="/inventory/counts"
          section={inv?.cycleCount}
          empty="No open cycle counts."
          renderRow={(c) => ({
            primary: c.location,
            secondary: `${c.lineCount} item${c.lineCount === 1 ? "" : "s"}`,
            right: c.status === "OPEN" ? "Open" : "Pending approval",
          })}
        />
        <StatusCard
          title="Quarantine"
          href="/inventory/quarantine"
          section={inv?.quarantine}
          empty="Nothing in quarantine."
          renderRow={(r) => ({
            primary: r.sku,
            secondary: `${r.name} · ${r.location}`,
            right: `${r.quantity} quarantined`,
          })}
        />
        <StatusCard
          title="In-Transit"
          href="/inventory/transfers"
          section={inv?.inTransit}
          empty="No transfers in transit."
          renderRow={(t) => ({
            primary: t.sku,
            secondary: `${t.from} → ${t.to}`,
            right: `${t.quantity} in transit`,
          })}
        />
        <StatusCard
          title="Backorders"
          href="/inventory/backorders"
          section={inv?.backorders}
          empty="No backorders waiting."
          renderRow={(b) => ({
            primary: b.sku,
            secondary: `Order ${b.orderNumber}`,
            right: `${b.quantity} waiting`,
          })}
        />
      </div>
    </div>
  );
}

// One compact inventory-status card: true total in the header, the first few
// rows below, and a link through to the full inventory page. `min-w-0` +
// `truncate` on the left column and `shrink-0` on the right keep long SKUs /
// names from pushing the layout wider than a phone screen.
function StatusCard({ title, href, section, empty, renderRow }) {
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h3 className="flex items-center gap-2 font-display text-base font-bold text-brand-charcoal">
          {title}
          <span className="rounded-full bg-brand-charcoal/5 px-2 py-0.5 text-xs font-semibold text-brand-charcoal/70">
            {section ? section.total : "—"}
          </span>
        </h3>
        <Link href={href} className="text-sm font-medium text-brand-red hover:underline">
          View all →
        </Link>
      </div>
      {!section ? (
        <p className="text-sm text-brand-charcoal/50">Loading…</p>
      ) : section.items.length === 0 ? (
        <p className="text-sm text-brand-charcoal/50">{empty}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-black/5">
          {section.items.map((item, i) => {
            const row = renderRow(item);
            return (
              <li key={i} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate font-mono text-sm font-medium text-brand-charcoal">{row.primary}</p>
                  <p className="truncate text-xs text-brand-charcoal/50">{row.secondary}</p>
                </div>
                <p className="shrink-0 text-right text-sm font-semibold text-brand-charcoal">{row.right}</p>
              </li>
            );
          })}
        </ul>
      )}
      {section && section.total > section.items.length && (
        <p className="mt-2 text-xs text-brand-charcoal/45">
          Showing {section.items.length} of {section.total}
        </p>
      )}
    </Card>
  );
}
