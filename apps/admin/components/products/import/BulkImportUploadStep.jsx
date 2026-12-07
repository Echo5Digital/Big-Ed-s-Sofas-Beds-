"use client";

import { useRef, useState } from "react";
import { FileSpreadsheet, Loader2, Upload } from "lucide-react";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { parseProductImportCsv } from "@/lib/productImportCsv";

// Step 1 of the Bulk Import wizard: pick a CSV file (the same shape the
// Products list's "Export" button produces, or a hand-edited copy) and parse
// it client-side. Nothing is sent to the server yet — that happens once the
// parent calls the preview endpoint with these rows. Accepts both a click-to-
// browse file input and a drag-and-drop drop zone over the same area, since
// staff commonly already have the exported/edited CSV open in a file manager
// right next to this page. Plain <div> here, not <Card> — Card doesn't
// forward arbitrary props (onDrop/onClick/role/etc.), so this mirrors its
// look directly instead.
export default function BulkImportUploadStep({ onParsed }) {
  const [error, setError] = useState(null);
  const [fileName, setFileName] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  async function processFile(file) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      setError("That doesn't look like a CSV file. Export one from the Products page, or save your sheet as .csv.");
      return;
    }
    setError(null);
    setFileName(file.name);
    setParsing(true);
    try {
      const text = await file.text();
      const { rows, unknownHeaders, unsupportedHeaders } = parseProductImportCsv(text);
      if (rows.length === 0) {
        setError("This file has no product rows to import.");
        return;
      }
      onParsed({ rows, unknownHeaders, unsupportedHeaders, fileName: file.name });
    } catch {
      setError("Failed to read this file. Make sure it's a CSV export from the Products page.");
    } finally {
      setParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleFileChange(e) {
    processFile(e.target.files?.[0]);
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragActive(false);
    processFile(e.dataTransfer.files?.[0]);
  }

  function openPicker() {
    if (!parsing) fileInputRef.current?.click();
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        onClick={openPicker}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openPicker();
          }
        }}
        aria-label="Upload a product CSV file"
        className={`flex cursor-pointer flex-col items-center gap-4 rounded-xl border-2 border-dashed bg-white py-14 text-center shadow-sm transition-colors ${
          dragActive ? "border-brand-red bg-brand-red/5" : "border-black/15 hover:border-black/25 hover:bg-black/2"
        }`}
      >
        <span
          className={`flex size-14 items-center justify-center rounded-full transition-colors ${
            dragActive ? "bg-brand-red text-white" : "bg-brand-red/10 text-brand-red"
          }`}
        >
          {parsing ? (
            <Loader2 className="size-7 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="size-7" aria-hidden="true" />
          )}
        </span>
        <div>
          <h2 className="font-display text-base font-bold text-brand-charcoal">
            {parsing ? "Reading your file…" : dragActive ? "Drop it here" : "Drag a CSV file here"}
          </h2>
          <p className="mt-1 max-w-md text-sm text-brand-charcoal/60">
            Or click anywhere in this box to browse. Use the same format as the Products page&rsquo;s Export button —
            rows whose Product ID matches an existing product update it; every other row creates a new product.
          </p>
        </div>
        {!parsing && <Button type="button">Choose CSV File</Button>}
        <input ref={fileInputRef} type="file" accept=".csv,text/csv" hidden onChange={handleFileChange} />
      </div>

      {fileName && !error && (
        <Card className="flex items-center gap-3 py-3">
          <FileSpreadsheet className="size-5 shrink-0 text-brand-charcoal/50" aria-hidden="true" />
          <span className="truncate text-sm text-brand-charcoal">{fileName}</span>
        </Card>
      )}
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}
