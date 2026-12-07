"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeftRight,
  ClipboardCheck,
  Hourglass,
  PackageSearch,
  PackagePlus,
  Search,
  SlidersHorizontal,
  Truck,
  TrendingUp,
} from "lucide-react";
import RequireAuth from "@/components/layout/RequireAuth";
import PageHeader from "@/components/ui/PageHeader";
import DataTable from "@/components/ui/DataTable";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { api, ApiClientError } from "@/lib/api/client";
import { INVENTORY_TO_PO_STORAGE_KEY } from "@/lib/inventoryToPurchaseOrder";

function AdjustModal({ open, onClose, balance, onDone }) {
  const [type, setType] = useState("ADJUSTMENT_INCREASE");
  const [quantity, setQuantity] = useState("");
  const [reasonCode, setReasonCode] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // The modal stays mounted between opens (see <AdjustModal> below), so
  // without this its fields would carry over from whatever row was adjusted
  // last — e.g. opening Adjust on a new row would silently show the previous
  // row's quantity and reason code, risking an adjustment on the wrong row
  // going through with stale values.
  function resetForm() {
    setType("ADJUSTMENT_INCREASE");
    setQuantity("");
    setReasonCode("");
    setError(null);
  }

  function handleClose() {
    resetForm();
    onClose();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.post("/inventory/adjust", {
        variantId: balance.variantId,
        locationId: balance.locationId,
        type,
        quantity: Number(quantity),
        reasonCode,
      });
      resetForm();
      onDone();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to adjust stock.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!balance) return null;

  return (
    <Modal open={open} onClose={handleClose} title={`Adjust Stock — ${balance.sku}`}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="text-sm text-brand-charcoal/60">
          {balance.productName} at {balance.locationName}. Currently {balance.onHand} on hand.
        </p>

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-brand-charcoal">Adjustment type</label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
          >
            <option value="ADJUSTMENT_INCREASE">Increase on-hand</option>
            <option value="ADJUSTMENT_DECREASE">Decrease on-hand</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-brand-charcoal">Quantity</label>
          <input
            type="number"
            min="1"
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-brand-charcoal">Reason code</label>
          <input
            required
            placeholder="e.g. damaged, found_in_count, shrinkage"
            value={reasonCode}
            onChange={(e) => setReasonCode(e.target.value)}
            className="rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
          />
        </div>

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <div className="flex gap-3">
          <Button type="submit" disabled={submitting}>
            {submitting ? "Saving…" : "Save Adjustment"}
          </Button>
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// Adjust/Transfer act on a single location's balance, but a table row is now
// one product with a balance per location (see groupByVariant below) — this
// asks which location's balance to act on before handing off to the same
// AdjustModal/TransferModal those already-built flows use.
function LocationPickerModal({ open, onClose, title, product, locationBalances, onPick }) {
  if (!product) return null;

  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="flex flex-col gap-2">
        <p className="text-sm text-brand-charcoal/60">
          {product.productName} ({product.sku}) — choose a location.
        </p>
        {locationBalances.map((lb) => (
          <button
            key={lb.locationId}
            type="button"
            onClick={() => onPick(lb)}
            className="flex items-center justify-between rounded-lg border border-black/15 px-3 py-2.5 text-left text-sm font-semibold text-brand-charcoal hover:bg-gray-50"
          >
            {lb.locationName}
            <span className="text-brand-charcoal/60">{lb.availableToSell} available</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}

function TransferModal({ open, onClose, balance, locations, onDone }) {
  const [toLocationId, setToLocationId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const destinations = locations.filter((l) => l.id !== balance?.locationId);

  // Same reasoning as AdjustModal.resetForm: this modal stays mounted
  // between opens, so without resetting, the destination/quantity/notes from
  // the last transfer would silently reappear when transferring a different
  // row's stock.
  function resetForm() {
    setToLocationId("");
    setQuantity("");
    setNotes("");
    setError(null);
  }

  function handleClose() {
    resetForm();
    onClose();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.post("/inventory/transfer", {
        variantId: balance.variantId,
        fromLocationId: balance.locationId,
        toLocationId,
        quantity: Number(quantity),
        notes: notes || undefined,
      });
      resetForm();
      onDone();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to transfer stock.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!balance) return null;

  return (
    <Modal open={open} onClose={handleClose} title={`Transfer Stock — ${balance.sku}`}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="text-sm text-brand-charcoal/60">
          From {balance.locationName}. Available to sell: {balance.availableToSell}.
        </p>
        <p className="text-xs text-brand-charcoal/50">
          Stock leaves {balance.locationName} immediately but won&apos;t count as available at the destination until
          the transfer is marked received — see Inventory → In-Transit Transfers.
        </p>

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-brand-charcoal">Destination location</label>
          <select
            required
            value={toLocationId}
            onChange={(e) => setToLocationId(e.target.value)}
            className="rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
          >
            <option value="">Select a location</option>
            {destinations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-brand-charcoal">Quantity</label>
          <input
            type="number"
            min="1"
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
          />
        </div>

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
            {submitting ? "Transferring…" : "Transfer"}
          </Button>
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function FloorHoldModal({ open, onClose, balance, onDone }) {
  const [action, setAction] = useState("HOLD");
  const [quantity, setQuantity] = useState("");
  const [reasonCode, setReasonCode] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  function resetForm() {
    setAction("HOLD");
    setQuantity("");
    setReasonCode("");
    setError(null);
  }

  function handleClose() {
    resetForm();
    onClose();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.post("/inventory/floor-hold", {
        variantId: balance.variantId,
        locationId: balance.locationId,
        action,
        quantity: Number(quantity),
        reasonCode,
      });
      resetForm();
      onDone();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Failed to update floor hold.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!balance) return null;

  return (
    <Modal open={open} onClose={handleClose} title={`Floor Hold — ${balance.sku}`}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="text-sm text-brand-charcoal/60">
          At {balance.locationName}. Available to sell: {balance.availableToSell}. Currently floor-held:{" "}
          {balance.floorHold}.
        </p>

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-brand-charcoal">Action</label>
          <select
            value={action}
            onChange={(e) => setAction(e.target.value)}
            className="rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
          >
            <option value="HOLD">Hold for showroom display</option>
            <option value="RELEASE">Release back to sellable stock</option>
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-brand-charcoal">Quantity</label>
          <input
            type="number"
            min="1"
            required
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-brand-charcoal">Reason code</label>
          <input
            required
            placeholder="e.g. showroom_floor_model"
            value={reasonCode}
            onChange={(e) => setReasonCode(e.target.value)}
            className="rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
          />
        </div>

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        <div className="flex gap-3">
          <Button type="submit" disabled={submitting}>
            {submitting ? "Saving…" : action === "HOLD" ? "Hold" : "Release"}
          </Button>
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function InventoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [balances, setBalances] = useState(null);
  const [locations, setLocations] = useState([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const requestIdRef = useRef(0);

  // 300ms debounce before the search term actually drives a request —
  // matches the pattern already used elsewhere in this app (e.g.
  // CustomersTab.jsx). Previously this page fetched every StockBalance row
  // (one per variant PER location — 1400+ rows for a 700-product catalog
  // across 2 locations) on every visit and filtered client-side; now the
  // search term is sent to the server instead.
  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timeout);
  }, [search]);

  // The URL is the source of truth for this filter so it can be deep-linked —
  // the dashboard's "Requires Attention → View all" opens
  // /inventory?lowStockOnly=true — and stays correct across back/forward and
  // sidebar navigation (a plain useState would keep a stale value when only
  // the query string changes on this same page).
  const lowStockOnly = searchParams.get("lowStockOnly") === "true";
  const [error, setError] = useState(null);
  const [adjustTarget, setAdjustTarget] = useState(null);
  const [transferTarget, setTransferTarget] = useState(null);
  const [floorHoldTarget, setFloorHoldTarget] = useState(null);
  // Set to the grouped product row while its location picker is open; cleared
  // once a location is chosen (which then opens the real Adjust/Transfer
  // modal above) or the picker is dismissed.
  const [pickingLocationFor, setPickingLocationFor] = useState(null);
  const [pickerAction, setPickerAction] = useState(null);
  // Only shown/used in the Low Stock Only view — filters which supplier's
  // items are listed, and also presets the new PO's supplier when sending a
  // selection to Purchasing.
  const [supplierFilter, setSupplierFilter] = useState("");
  const [selectedVariantIds, setSelectedVariantIds] = useState(new Set());

  function setLowStockOnly(checked) {
    router.replace(checked ? "/inventory?lowStockOnly=true" : "/inventory", { scroll: false });
    // Both the supplier filter and any row selection only make sense in the
    // low-stock view they were created for — stale leftovers would otherwise
    // silently carry over (e.g. a supplier filter from low-stock mode still
    // narrowing the full list after unchecking it).
    setSupplierFilter("");
    setSelectedVariantIds(new Set());
  }

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (lowStockOnly) params.set("lowStockOnly", "true");
    if (lowStockOnly && supplierFilter) params.set("supplierId", supplierFilter);
    if (debouncedSearch) params.set("q", debouncedSearch);
    const query = params.toString();
    const requestId = ++requestIdRef.current;
    api
      .get(`/inventory/balances${query ? `?${query}` : ""}`)
      .then((data) => {
        // Guards against a slow earlier search's response landing after a
        // faster later one's and overwriting it with stale/mismatched rows.
        if (requestId !== requestIdRef.current) return;
        setBalances(data.balances);
        setError(null);
      })
      .catch((err) => {
        if (requestId !== requestIdRef.current) return;
        setError(err instanceof ApiClientError ? err.message : "Failed to load inventory.");
      });
  }, [lowStockOnly, supplierFilter, debouncedSearch]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api
      .getCached("/inventory/locations")
      .then((data) => setLocations(data.locations))
      .catch(() => setLocations([]));
  }, []);

  const [suppliers, setSuppliers] = useState([]);
  useEffect(() => {
    api
      .get("/purchasing/suppliers")
      .then((data) => setSuppliers(data.suppliers.filter((s) => s.isActive)))
      .catch(() => setSuppliers([]));
  }, []);

  // One StockBalance row exists per variant+location (see GET /inventory/balances),
  // which used to mean the same product appeared twice — once per location.
  // Grouping by variantId here collapses that into a single product row with
  // a balance per location, shown as its own column below.
  const groupedBalances = useMemo(() => {
    if (!balances) return balances;
    const byVariant = new Map();
    for (const b of balances) {
      if (!byVariant.has(b.variantId)) {
        byVariant.set(b.variantId, {
          id: b.variantId,
          variantId: b.variantId,
          sku: b.sku,
          productName: b.productName,
          costCents: b.costCents,
          supplierId: b.supplierId,
          supplierName: b.supplierName,
          suggestedReorderQty: 0,
          locationBalances: [],
        });
      }
      const row = byVariant.get(b.variantId);
      row.locationBalances.push(b);
      row.suggestedReorderQty += b.suggestedReorderQty;
    }
    return Array.from(byVariant.values());
  }, [balances]);

  // Search is now server-side (see `load` above) — groupedBalances already
  // reflects the current search term, nothing further to filter client-side.
  const filteredBalances = groupedBalances;

  // Suppliers actually present among the currently-loaded low-stock rows —
  // narrower and more useful than the full supplier list, which would mostly
  // show suppliers with nothing currently low.
  const suppliersInView = useMemo(() => {
    if (!groupedBalances) return [];
    const ids = new Set(groupedBalances.filter((b) => b.supplierId).map((b) => b.supplierId));
    return suppliers.filter((s) => ids.has(s.id));
  }, [groupedBalances, suppliers]);

  const toggleSelected = useCallback((variantId) => {
    setSelectedVariantIds((prev) => {
      const next = new Set(prev);
      if (next.has(variantId)) next.delete(variantId);
      else next.add(variantId);
      return next;
    });
  }, []);

  const toggleSelectAllVisible = useCallback(() => {
    setSelectedVariantIds((prev) => {
      const visibleIds = (filteredBalances ?? []).map((b) => b.variantId);
      const allSelected = visibleIds.length > 0 && visibleIds.every((id) => prev.has(id));
      return allSelected ? new Set() : new Set(visibleIds);
    });
  }, [filteredBalances]);

  const [bulkPoError, setBulkPoError] = useState(null);
  const [creatingBulkPos, setCreatingBulkPos] = useState(false);

  // A single PO belongs to one supplier. When every selected row shares one
  // supplier, hand the selection off to the New PO editor (via sessionStorage
  // — see lib/inventoryToPurchaseOrder.js) so expected qty/cost/date can
  // still be reviewed before saving. When the selection spans suppliers,
  // there's no single editor to open, so instead create one DRAFT PO per
  // supplier directly via the API and send staff to the Purchase Orders list
  // to open and finish each one (location defaults to the first active
  // location; qty/date are left for editing on the draft).
  const sendToPurchaseOrder = useCallback(
    (rows) => {
      const distinctSupplierIds = new Set(rows.map((r) => r.supplierId).filter(Boolean));

      if (distinctSupplierIds.size <= 1) {
        const payload = {
          supplierId: supplierFilter || rows[0]?.supplierId || "",
          lines: rows.map((r) => ({
            variantId: r.variantId,
            sku: r.sku,
            productName: r.productName,
            expectedQty: r.suggestedReorderQty || 1,
            unitCostCents: r.costCents ?? 0,
          })),
        };
        sessionStorage.setItem(INVENTORY_TO_PO_STORAGE_KEY, JSON.stringify(payload));
        router.push("/purchasing/new?fromInventory=1");
        return;
      }

      setBulkPoError(null);
      const defaultLocationId = locations[0]?.id;
      if (!defaultLocationId) {
        setBulkPoError("No receiving location is set up yet — add one before creating purchase orders.");
        return;
      }

      const bySupplier = new Map();
      for (const r of rows) {
        if (!r.supplierId) continue;
        if (!bySupplier.has(r.supplierId)) bySupplier.set(r.supplierId, []);
        bySupplier.get(r.supplierId).push(r);
      }

      setCreatingBulkPos(true);
      Promise.all(
        Array.from(bySupplier.entries()).map(([supplierId, supplierRows]) =>
          api.post("/purchasing/purchase-orders", {
            supplierId,
            locationId: defaultLocationId,
            lines: supplierRows.map((r) => ({
              variantId: r.variantId,
              expectedQty: r.suggestedReorderQty || 1,
              unitCostCents: r.costCents ?? 0,
            })),
          })
        )
      )
        .then(() => {
          setSelectedVariantIds(new Set());
          router.push("/purchasing");
        })
        .catch((err) => {
          setBulkPoError(err instanceof ApiClientError ? err.message : "Failed to create one or more purchase orders.");
        })
        .finally(() => setCreatingBulkPos(false));
    },
    [supplierFilter, router, locations]
  );

  const [bulkIncreaseError, setBulkIncreaseError] = useState(null);
  const [increasingStock, setIncreasingStock] = useState(false);

  // Direct stock increase for every selected row, skipping the purchase/
  // receiving flow entirely — e.g. stock already arrived on the floor and
  // just needs correcting on hand right away. A selected row may have a
  // balance at more than one location (see groupedBalances above), and only
  // some of those locations may actually be low, so this fires one
  // POST /inventory/adjust per (variant, location) with suggestedReorderQty
  // > 0 — the same per-location suggestion already shown in the table and
  // already reused by sendToPurchaseOrder above, not a flat qty applied
  // everywhere regardless of how low that location actually is. Uses one
  // fixed reasonCode for the whole batch (adjustStock still writes a normal
  // StockMovement + AuditLog row per adjustment, so every increase stays
  // fully traceable) rather than prompting for a reason per row/location,
  // which a bulk action has no good place to collect.
  const increaseStockForSelection = useCallback((rows) => {
    const targets = rows.flatMap((r) =>
      r.locationBalances
        .filter((lb) => lb.suggestedReorderQty > 0)
        .map((lb) => ({ variantId: lb.variantId, locationId: lb.locationId, quantity: lb.suggestedReorderQty }))
    );
    if (targets.length === 0) return;

    setBulkIncreaseError(null);
    setIncreasingStock(true);
    Promise.all(
      targets.map((t) =>
        api.post("/inventory/adjust", {
          variantId: t.variantId,
          locationId: t.locationId,
          type: "ADJUSTMENT_INCREASE",
          quantity: t.quantity,
          reasonCode: "bulk_restock_low_stock",
        })
      )
    )
      .then(() => {
        setSelectedVariantIds(new Set());
        load();
      })
      .catch((err) => {
        setBulkIncreaseError(err instanceof ApiClientError ? err.message : "Failed to increase stock for one or more items.");
      })
      .finally(() => setIncreasingStock(false));
  }, [load]);

  const openAdjust = useCallback((product) => {
    if (product.locationBalances.length === 1) {
      setAdjustTarget(product.locationBalances[0]);
      return;
    }
    setPickerAction("adjust");
    setPickingLocationFor(product);
  }, []);

  const openTransfer = useCallback((product) => {
    if (product.locationBalances.length === 1) {
      setTransferTarget(product.locationBalances[0]);
      return;
    }
    setPickerAction("transfer");
    setPickingLocationFor(product);
  }, []);

  const openFloorHold = useCallback((product) => {
    if (product.locationBalances.length === 1) {
      setFloorHoldTarget(product.locationBalances[0]);
      return;
    }
    setPickerAction("floorHold");
    setPickingLocationFor(product);
  }, []);

  function handleLocationPicked(locationBalance) {
    if (pickerAction === "adjust") setAdjustTarget(locationBalance);
    if (pickerAction === "transfer") setTransferTarget(locationBalance);
    if (pickerAction === "floorHold") setFloorHoldTarget(locationBalance);
    setPickingLocationFor(null);
    setPickerAction(null);
  }

  // One column per active location (Showroom, Warehouse, ...) instead of a
  // single "Location" column with duplicate product rows. Available to Sell
  // is shown rather than On Hand, since that's the number staff act on day to
  // day — see inventory.service.js: onHand - reserved - quarantined.
  const columns = useMemo(
    () => [
      ...(lowStockOnly
        ? [
            {
              key: "select",
              header: (
                <input
                  type="checkbox"
                  aria-label="Select all visible rows"
                  checked={
                    (filteredBalances ?? []).length > 0 &&
                    (filteredBalances ?? []).every((b) => selectedVariantIds.has(b.variantId))
                  }
                  onChange={toggleSelectAllVisible}
                  className="size-4 rounded border-black/20 text-brand-red focus:ring-brand-red"
                />
              ),
              render: (r) => (
                <input
                  type="checkbox"
                  aria-label={`Select ${r.productName}`}
                  checked={selectedVariantIds.has(r.variantId)}
                  onChange={() => toggleSelected(r.variantId)}
                  className="size-4 rounded border-black/20 text-brand-red focus:ring-brand-red"
                />
              ),
            },
          ]
        : []),
      {
        key: "actions",
        header: "",
        render: (r) => (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => openAdjust(r)}
              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-black/15 px-3 py-1.5 text-xs font-semibold hover:bg-gray-50"
            >
              <SlidersHorizontal className="size-3.5" aria-hidden="true" />
              Adjust
            </button>
            <button
              type="button"
              onClick={() => openTransfer(r)}
              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-black/15 px-3 py-1.5 text-xs font-semibold hover:bg-gray-50"
            >
              <ArrowLeftRight className="size-3.5" aria-hidden="true" />
              Transfer
            </button>
            <button
              type="button"
              onClick={() => openFloorHold(r)}
              className="inline-flex min-h-9 items-center gap-1 rounded-full border border-black/15 px-3 py-1.5 text-xs font-semibold hover:bg-gray-50"
            >
              <PackageSearch className="size-3.5" aria-hidden="true" />
              Floor Hold
            </button>
          </div>
        ),
      },
      { key: "sku", header: "Product ID" },
      { key: "productName", header: "Product", render: (r) => r.productName },
      { key: "supplierName", header: "Supplier", render: (r) => r.supplierName ?? "—" },
      ...locations.map((location) => ({
        key: `location-${location.id}`,
        header: location.name,
        render: (r) => {
          const lb = r.locationBalances.find((b) => b.locationId === location.id);
          if (!lb) return "—";
          return (
            <div className="flex items-center gap-1.5">
              <Badge tone={lb.availableToSell === 0 ? "danger" : lb.availableToSell <= 2 ? "warning" : "success"}>
                {lb.availableToSell}
              </Badge>
              {lb.floorHold > 0 && (
                <span
                  title={`${lb.floorHold} unit${lb.floorHold === 1 ? "" : "s"} held for showroom display`}
                  className="text-xs text-brand-charcoal/50"
                >
                  +{lb.floorHold} floor
                </span>
              )}
            </div>
          );
        },
      })),
      {
        key: "suggestedReorderQty",
        header: "Suggested Reorder",
        render: (r) => (r.suggestedReorderQty > 0 ? r.suggestedReorderQty : "—"),
      },
    ],
    [
      locations,
      lowStockOnly,
      filteredBalances,
      selectedVariantIds,
      openAdjust,
      openTransfer,
      openFloorHold,
      toggleSelected,
      toggleSelectAllVisible,
    ]
  );

  const selectedRows = useMemo(
    () => (groupedBalances ?? []).filter((b) => selectedVariantIds.has(b.variantId)),
    [groupedBalances, selectedVariantIds]
  );

  const selectedIncreaseTargetCount = useMemo(
    () =>
      selectedRows.reduce(
        (sum, r) => sum + r.locationBalances.filter((lb) => lb.suggestedReorderQty > 0).length,
        0
      ),
    [selectedRows]
  );

  const selectedSupplierCount = useMemo(
    () => new Set(selectedRows.map((r) => r.supplierId).filter(Boolean)).size,
    [selectedRows]
  );

  return (
    <div>
      <PageHeader
        title="Inventory"
        subtitle="Stock by location, reservations, and adjustments"
        action={
          <div className="flex items-center gap-3">
            <Link
              href="/inventory/counts"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/15 px-3 py-1.5 text-sm font-semibold hover:bg-gray-50"
            >
              <ClipboardCheck className="size-4" aria-hidden="true" />
              Cycle Counts
            </Link>
            <Link
              href="/inventory/quarantine"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/15 px-3 py-1.5 text-sm font-semibold hover:bg-gray-50"
            >
              <PackageSearch className="size-4" aria-hidden="true" />
              Quarantine
            </Link>
            <Link
              href="/inventory/transfers"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/15 px-3 py-1.5 text-sm font-semibold hover:bg-gray-50"
            >
              <Truck className="size-4" aria-hidden="true" />
              In-Transit Transfers
            </Link>
            <Link
              href="/inventory/backorders"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-black/15 px-3 py-1.5 text-sm font-semibold hover:bg-gray-50"
            >
              <Hourglass className="size-4" aria-hidden="true" />
              Backorders
            </Link>
            <label className="flex min-h-9 items-center gap-2 py-1.5 text-sm font-medium text-brand-charcoal">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
                className="size-4 rounded border-black/20 text-brand-red focus:ring-brand-red"
              />
              Low stock only
            </label>
          </div>
        }
      />

      {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:max-w-xs sm:flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-brand-charcoal/40"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Product ID or name"
            aria-label="Search inventory by Product ID or name"
            className="w-full rounded-lg border border-black/15 py-2 pl-9 pr-3 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
          />
        </div>

        {lowStockOnly && (
          <div className="flex flex-col gap-1.5 sm:w-56">
            <label htmlFor="supplier-filter" className="sr-only">
              Filter by supplier
            </label>
            <select
              id="supplier-filter"
              value={supplierFilter}
              onChange={(e) => setSupplierFilter(e.target.value)}
              className="rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
            >
              <option value="">All suppliers</option>
              {suppliersInView.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {lowStockOnly && selectedRows.length > 0 && (
        <div className="mb-4 flex flex-col gap-3 rounded-xl border border-brand-red/20 bg-brand-red/5 p-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-brand-charcoal">
                {selectedRows.length} item{selectedRows.length === 1 ? "" : "s"} selected
              </p>
              {selectedSupplierCount > 1 && (
                <p className="text-xs text-brand-charcoal/60">
                  Spans {selectedSupplierCount} suppliers — a draft PO will be created per supplier.
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                icon={TrendingUp}
                disabled={increasingStock || selectedIncreaseTargetCount === 0}
                onClick={() => increaseStockForSelection(selectedRows)}
                title={
                  selectedIncreaseTargetCount === 0
                    ? "None of the selected items are currently below the low-stock threshold"
                    : undefined
                }
              >
                {increasingStock ? "Increasing…" : "Increase Stock"}
              </Button>
              <Button
                size="sm"
                icon={PackagePlus}
                disabled={creatingBulkPos}
                onClick={() => sendToPurchaseOrder(selectedRows)}
              >
                {creatingBulkPos ? "Creating…" : "Create Purchase Order"}
              </Button>
            </div>
          </div>
          {bulkPoError && <p className="text-sm text-red-700">{bulkPoError}</p>}
          {bulkIncreaseError && <p className="text-sm text-red-700">{bulkIncreaseError}</p>}
        </div>
      )}

      <DataTable
        columns={columns}
        stickyScrollbar
        rows={filteredBalances}
        emptyMessage={
          balances && balances.length > 0 ? "No stock balances match your search." : "No stock balances found."
        }
      />

      <LocationPickerModal
        open={Boolean(pickingLocationFor)}
        title={
          pickerAction === "transfer"
            ? "Transfer Stock — choose location"
            : pickerAction === "floorHold"
              ? "Floor Hold — choose location"
              : "Adjust Stock — choose location"
        }
        product={pickingLocationFor}
        locationBalances={pickingLocationFor?.locationBalances ?? []}
        onClose={() => {
          setPickingLocationFor(null);
          setPickerAction(null);
        }}
        onPick={handleLocationPicked}
      />
      <AdjustModal
        open={Boolean(adjustTarget)}
        balance={adjustTarget}
        onClose={() => setAdjustTarget(null)}
        onDone={() => {
          setAdjustTarget(null);
          load();
        }}
      />
      <TransferModal
        open={Boolean(transferTarget)}
        balance={transferTarget}
        locations={locations}
        onClose={() => setTransferTarget(null)}
        onDone={() => {
          setTransferTarget(null);
          load();
        }}
      />
      <FloorHoldModal
        open={Boolean(floorHoldTarget)}
        balance={floorHoldTarget}
        onClose={() => setFloorHoldTarget(null)}
        onDone={() => {
          setFloorHoldTarget(null);
          load();
        }}
      />
    </div>
  );
}

export default function InventoryPage() {
  return (
    <RequireAuth permission="inventory:read">
      {/* useSearchParams needs a Suspense boundary so the route can still be prerendered. */}
      <Suspense fallback={null}>
        <InventoryContent />
      </Suspense>
    </RequireAuth>
  );
}
