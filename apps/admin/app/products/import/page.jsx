"use client";

import { useEffect, useState } from "react";
import RequireAuth from "@/components/layout/RequireAuth";
import PageHeader from "@/components/ui/PageHeader";
import { api } from "@/lib/api/client";
import BulkImportUploadStep from "@/components/products/import/BulkImportUploadStep";
import BulkImportMapStep from "@/components/products/import/BulkImportMapStep";
import BulkImportMediaStep from "@/components/products/import/BulkImportMediaStep";
import BulkImportCompleteStep from "@/components/products/import/BulkImportCompleteStep";

const STEPS = [
  { key: "upload", label: "Upload CSV" },
  { key: "map", label: "Map & Fix" },
  { key: "media", label: "Bulk Images" },
  { key: "complete", label: "Complete" },
];

function StepIndicator({ activeKey }) {
  const activeIndex = STEPS.findIndex((s) => s.key === activeKey);
  return (
    <ol className="mb-6 flex items-center gap-2 text-sm">
      {STEPS.map((step, i) => (
        <li key={step.key} className="flex items-center gap-2">
          <span
            className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
              i <= activeIndex ? "bg-brand-red text-white" : "bg-black/10 text-brand-charcoal/50"
            }`}
          >
            {i + 1}
          </span>
          <span className={i <= activeIndex ? "font-semibold text-brand-charcoal" : "text-brand-charcoal/50"}>
            {step.label}
          </span>
          {i < STEPS.length - 1 && <span className="mx-1 h-px w-6 bg-black/10" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  );
}

// Admin Products "Bulk Import" wizard: Upload CSV -> Map & Fix -> Bulk
// Images -> Complete. Each step is a dedicated component; this page only
// owns which step is active and the data handed from one step to the next.
// Rows matched by SKU to an existing variant are updated in place; every
// other row creates a new product (see POST .../bulk-import/preview+commit).
function BulkImportContent() {
  const [step, setStep] = useState("upload");
  const [parsedRows, setParsedRows] = useState(null);
  const [unknownHeaders, setUnknownHeaders] = useState([]);
  const [unsupportedHeaders, setUnsupportedHeaders] = useState([]);
  const [commitResults, setCommitResults] = useState(null);
  const [mediaResults, setMediaResults] = useState(null);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  useEffect(() => {
    api
      .getCached("/catalog/categories")
      .then((data) => setCategories(data.categories))
      .catch(() => setCategories([]));
    api
      .get("/purchasing/suppliers")
      .then((data) => setSuppliers(data.suppliers.filter((s) => s.isActive)))
      .catch(() => setSuppliers([]));
  }, []);

  function handleParsed({ rows, unknownHeaders: unknown, unsupportedHeaders: unsupported }) {
    setParsedRows(rows);
    setUnknownHeaders(unknown);
    setUnsupportedHeaders(unsupported);
    setStep("map");
  }

  function handleCommitted(results) {
    setCommitResults(results);
    setStep("media");
  }

  function handleMediaDone(results) {
    setMediaResults(results);
    setStep("complete");
  }

  function handleMediaSkipped() {
    setMediaResults(null);
    setStep("complete");
  }

  return (
    <div>
      <PageHeader title="Bulk Import Products" subtitle="Import or update products from a CSV file, then attach images in bulk" />
      <StepIndicator activeKey={step} />

      {step === "upload" && <BulkImportUploadStep onParsed={handleParsed} />}

      {step === "map" && (
        <BulkImportMapStep
          rows={parsedRows}
          unknownHeaders={unknownHeaders}
          unsupportedHeaders={unsupportedHeaders}
          categories={categories}
          suppliers={suppliers}
          onBack={() => setStep("upload")}
          onCommitted={handleCommitted}
        />
      )}

      {step === "media" && <BulkImportMediaStep onDone={handleMediaDone} onSkip={handleMediaSkipped} />}

      {step === "complete" && <BulkImportCompleteStep commitResults={commitResults} mediaResults={mediaResults} />}
    </div>
  );
}

export default function BulkImportPage() {
  return (
    <RequireAuth permission="catalog:write">
      <BulkImportContent />
    </RequireAuth>
  );
}
