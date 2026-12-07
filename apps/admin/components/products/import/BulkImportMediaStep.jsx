"use client";

import { useEffect, useRef, useState } from "react";
import { ImageIcon, Trash2, Upload } from "lucide-react";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { api, ApiClientError } from "@/lib/api/client";
import { compressImages } from "@/lib/compressImage";
import { buildMediaLookupIndex, matchFilesToProducts } from "@/lib/matchMediaFilenames";

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const ALLOWED_VIDEO_TYPES = new Set(["video/mp4", "video/webm", "video/quicktime"]);
// Mirrors the server's own cap (apps/api/src/routes/catalog.routes.js's
// uploadVideo multer limit) so an oversized file is rejected immediately,
// client-side, with a clear message — rather than uploading tens of MB only
// to have the server reject it afterward. No client-side video compression
// is attempted (would need a real transcoder — ffmpeg.wasm-class dependency
// — which isn't worth the ~30MB download and COOP/COEP header changes it
// requires for what this step needs).
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const IMAGE_BATCH_SIZE = 10; // matches POST /admin/images' multer limit
const VIDEO_BATCH_SIZE = 5; // matches POST /admin/videos' multer limit

function chunk(array, size) {
  const out = [];
  for (let i = 0; i < array.length; i += size) out.push(array.slice(i, i + size));
  return out;
}

// Step 3 of the Bulk Import wizard: staff select a batch of image/video
// files (from any folder, not just products just imported) and this matches
// each filename to a product across the WHOLE catalog by SKU first, then by
// normalized product name. Unmatched files are listed so staff can
// multi-select the leftovers and type the SKU to assign them manually.
export default function BulkImportMediaStep({ onDone, onSkip }) {
  const [lookup, setLookup] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [matches, setMatches] = useState([]); // { file, sku, productName, method, kind }
  const [manualSkuInput, setManualSkuInput] = useState("");
  const [selectedUnmatched, setSelectedUnmatched] = useState(() => new Set());
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [progress, setProgress] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    api
      .get("/catalog/admin/products/media-lookup")
      .then((data) => setLookup(buildMediaLookupIndex(data.products)))
      .catch((err) => setLoadError(err instanceof ApiClientError ? err.message : "Failed to load the catalog."));
  }, []);

  function handleFiles(files) {
    if (files.length === 0 || !lookup) return;

    const valid = [];
    const rejected = [];
    for (const file of files) {
      const isImage = ALLOWED_IMAGE_TYPES.has(file.type);
      const isVideo = ALLOWED_VIDEO_TYPES.has(file.type);
      if (!isImage && !isVideo) {
        rejected.push(`${file.name}: unsupported file type.`);
        continue;
      }
      if (isVideo && file.size > MAX_VIDEO_BYTES) {
        rejected.push(`${file.name}: video exceeds 100MB — compress it before uploading.`);
        continue;
      }
      valid.push({ file, kind: isImage ? "image" : "video" });
    }

    const matched = matchFilesToProducts(
      valid.map((v) => v.file),
      lookup
    ).map((m, i) => ({ ...m, kind: valid[i].kind }));

    setMatches((prev) => [...prev, ...matched]);
    if (rejected.length > 0) setUploadError(rejected.join(" "));
  }

  function handleInputChange(e) {
    handleFiles(Array.from(e.target.files || []));
    e.target.value = "";
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragActive(false);
    handleFiles(Array.from(e.dataTransfer.files || []));
  }

  function openPicker() {
    fileInputRef.current?.click();
  }

  function toggleUnmatchedSelected(index) {
    setSelectedUnmatched((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function assignSelectedToSku() {
    const sku = manualSkuInput.trim();
    if (!sku || selectedUnmatched.size === 0) return;
    setMatches((prev) =>
      prev.map((m, i) => (selectedUnmatched.has(i) ? { ...m, sku, productName: null, method: "manual" } : m))
    );
    setSelectedUnmatched(new Set());
    setManualSkuInput("");
  }

  function removeMatch(index) {
    setMatches((prev) => prev.filter((_, i) => i !== index));
    setSelectedUnmatched((prev) => {
      const next = new Set();
      for (const i of prev) {
        if (i < index) next.add(i);
        else if (i > index) next.add(i - 1);
      }
      return next;
    });
  }

  const matchedCount = matches.filter((m) => m.sku).length;
  const unmatchedIndexes = matches.reduce((acc, m, i) => (m.sku ? acc : [...acc, i]), []);

  async function handleUploadAndAttach() {
    const toUpload = matches.filter((m) => m.sku);
    if (toUpload.length === 0) return;
    setUploading(true);
    setUploadError(null);

    try {
      // Compress images client-side before they ever leave the browser —
      // same canvas-based pass ProductImagePicker uses for a single-product
      // upload, applied here across however many files were batched in.
      const imageEntries = toUpload.filter((m) => m.kind === "image");
      const videoEntries = toUpload.filter((m) => m.kind === "video");
      const compressedImageFiles = await compressImages(imageEntries.map((m) => m.file));

      // Uploaded in small batches (matching each endpoint's own multer file
      // cap) rather than one file per request — far fewer round trips for a
      // folder of 50+ photos, while still respecting the server's per-request
      // limit.
      const uploadedImagesByOriginalIndex = new Map();
      for (const batch of chunk(
        imageEntries.map((m, i) => ({ m, file: compressedImageFiles[i] })),
        IMAGE_BATCH_SIZE
      )) {
        const formData = new FormData();
        batch.forEach(({ file }) => formData.append("images", file));
        const data = await api.upload("/catalog/admin/images", formData);
        batch.forEach(({ m }, i) => uploadedImagesByOriginalIndex.set(m, data.images[i]));
      }

      const uploadedVideosByOriginalIndex = new Map();
      for (const batch of chunk(videoEntries, VIDEO_BATCH_SIZE)) {
        const formData = new FormData();
        batch.forEach((m) => formData.append("videos", m.file));
        const data = await api.upload("/catalog/admin/videos", formData);
        batch.forEach((m, i) => uploadedVideosByOriginalIndex.set(m, data.videos[i]));
      }

      setProgress("Attaching uploaded media to products…");

      const attachmentsBySku = new Map();
      for (const m of imageEntries) {
        const uploaded = uploadedImagesByOriginalIndex.get(m);
        if (!uploaded) continue;
        const entry = attachmentsBySku.get(m.sku) ?? { sku: m.sku, images: [], videos: [] };
        entry.images.push(uploaded);
        attachmentsBySku.set(m.sku, entry);
      }
      for (const m of videoEntries) {
        const uploaded = uploadedVideosByOriginalIndex.get(m);
        if (!uploaded) continue;
        const entry = attachmentsBySku.get(m.sku) ?? { sku: m.sku, images: [], videos: [] };
        entry.videos.push(uploaded);
        attachmentsBySku.set(m.sku, entry);
      }

      const data = await api.post("/catalog/admin/products/bulk-attach-media", {
        attachments: [...attachmentsBySku.values()],
      });
      onDone(data.results);
    } catch (err) {
      setUploadError(err instanceof ApiClientError ? err.message : "Failed to upload and attach media.");
    } finally {
      setUploading(false);
      setProgress(null);
    }
  }

  if (loadError) {
    return <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{loadError}</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        onDragOver={(e) => {
          if (!lookup) return;
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={lookup ? handleDrop : undefined}
        onClick={lookup ? openPicker : undefined}
        role="button"
        tabIndex={lookup ? 0 : -1}
        onKeyDown={(e) => {
          if (lookup && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            openPicker();
          }
        }}
        aria-label="Upload image or video files"
        className={`flex flex-col items-center gap-3 rounded-xl border-2 border-dashed bg-white py-10 text-center shadow-sm transition-colors ${
          !lookup
            ? "cursor-wait border-black/10"
            : dragActive
              ? "cursor-pointer border-brand-red bg-brand-red/5"
              : "cursor-pointer border-black/15 hover:border-black/25 hover:bg-black/2"
        }`}
      >
        <span
          className={`flex size-11 items-center justify-center rounded-full transition-colors ${
            dragActive ? "bg-brand-red text-white" : "bg-brand-red/10 text-brand-red"
          }`}
        >
          {lookup ? <ImageIcon className="size-5" aria-hidden="true" /> : <Upload className="size-5" aria-hidden="true" />}
        </span>
        <div>
          <h2 className="font-display text-base font-bold text-brand-charcoal">
            {!lookup ? "Loading catalog…" : dragActive ? "Drop files here" : "Drag images or videos here"}
          </h2>
          <p className="mt-1 max-w-md text-sm text-brand-charcoal/60">
            Or click to browse (optional step). Filenames matching a Product ID (e.g. &ldquo;ABC-123.jpg&rdquo;) or a
            product name are matched automatically across the whole catalog.
          </p>
        </div>
        {lookup && <Button type="button">Select Files</Button>}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
          multiple
          hidden
          onChange={handleInputChange}
        />
      </div>
      {uploadError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{uploadError}</p>}

      {matches.length > 0 && (
        <>
          <Card className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-brand-charcoal">
              Matched ({matchedCount}/{matches.length})
            </h3>
            <ul className="flex flex-col gap-1 text-sm">
              {matches
                .map((m, i) => ({ m, i }))
                .filter(({ m }) => m.sku)
                .map(({ m, i }) => (
                  <li key={i} className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2">
                    <span className="truncate">{m.file.name}</span>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge tone={m.method === "manual" ? "warning" : "success"}>
                        {m.sku}
                        {m.method === "name" ? " (by name)" : ""}
                        {m.method === "manual" ? " (manual)" : ""}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => removeMatch(i)}
                        aria-label={`Remove ${m.file.name}`}
                        title="Remove"
                        className="rounded-lg p-1 text-brand-charcoal/50 transition-colors hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
            </ul>
          </Card>

          {unmatchedIndexes.length > 0 && (
            <Card className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold text-brand-charcoal">Unmatched — assign manually</h3>
              <ul className="flex flex-col gap-1 text-sm">
                {unmatchedIndexes.map((i) => (
                  <li key={i} className="flex items-center gap-3 rounded-lg bg-amber-50 px-3 py-2">
                    <input
                      type="checkbox"
                      checked={selectedUnmatched.has(i)}
                      onChange={() => toggleUnmatchedSelected(i)}
                      className="size-4 rounded border-black/30 text-brand-red focus:ring-brand-red"
                      aria-label={`Select ${matches[i].file.name}`}
                    />
                    <span className="truncate">{matches[i].file.name}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={manualSkuInput}
                  onChange={(e) => setManualSkuInput(e.target.value)}
                  placeholder="Type a Product ID to assign the selected file(s) to"
                  className="min-w-0 flex-1 rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={assignSelectedToSku}
                  disabled={!manualSkuInput.trim() || selectedUnmatched.size === 0}
                >
                  Assign Selected ({selectedUnmatched.size})
                </Button>
              </div>
            </Card>
          )}
        </>
      )}

      {progress && <p className="text-sm text-brand-charcoal/60">{progress}</p>}

      <div className="flex gap-3">
        <Button type="button" onClick={handleUploadAndAttach} disabled={uploading || matchedCount === 0}>
          {uploading ? "Uploading…" : `Next: Upload & Attach (${matchedCount})`}
        </Button>
        <Button type="button" variant="outline" onClick={onSkip} disabled={uploading}>
          Skip to Finish
        </Button>
      </div>
    </div>
  );
}
