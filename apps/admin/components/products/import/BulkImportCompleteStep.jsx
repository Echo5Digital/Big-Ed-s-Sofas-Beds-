"use client";

import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";

// Step 4 of the Bulk Import wizard: a plain summary of what actually
// happened, split out from any row/file that failed — never a single bare
// "Done", since a bulk operation across many rows commonly has partial
// failures that staff need called out, not buried in a success message.
export default function BulkImportCompleteStep({ commitResults, mediaResults }) {
  const created = commitResults.filter((r) => r.status === "created").length;
  const updated = commitResults.filter((r) => r.status === "updated").length;
  const failedRows = commitResults.filter((r) => r.status === "failed");

  const attached = (mediaResults ?? []).filter((r) => r.status === "attached").length;
  const failedMedia = (mediaResults ?? []).filter((r) => r.status === "failed");

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col items-center gap-3 py-10 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-green-100 text-green-700">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </span>
        <h2 className="font-display text-base font-bold text-brand-charcoal">Import complete</h2>
        <div className="flex flex-wrap justify-center gap-x-6 gap-y-1 text-sm text-brand-charcoal/70">
          <span>{created} product(s) created</span>
          <span>{updated} product(s) updated</span>
          {mediaResults && <span>{attached} product(s) got new images/videos</span>}
        </div>
      </Card>

      {failedRows.length > 0 && (
        <Card>
          <h3 className="mb-2 text-sm font-semibold text-red-700">{failedRows.length} row(s) failed to import</h3>
          <ul className="flex flex-col gap-1 text-sm text-brand-charcoal/70">
            {failedRows.map((r) => (
              <li key={r.rowIndex}>
                Row {r.rowIndex} ({r.sku}): {r.error}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {failedMedia.length > 0 && (
        <Card>
          <h3 className="mb-2 text-sm font-semibold text-red-700">{failedMedia.length} file(s) failed to attach</h3>
          <ul className="flex flex-col gap-1 text-sm text-brand-charcoal/70">
            {failedMedia.map((r, i) => (
              <li key={i}>
                {r.sku}: {r.error}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div>
        <Link href="/products">
          <Button type="button">Back to Products</Button>
        </Link>
      </div>
    </div>
  );
}
