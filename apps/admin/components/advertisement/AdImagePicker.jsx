"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Upload, X } from "lucide-react";
import { api, ApiClientError } from "@/lib/api/client";

// Single-image variant of ProductImagePicker.jsx's upload flow — an
// advertisement has exactly one optional image, so there's no gallery,
// reordering, or URL-by-hand input to carry over from that component.
export default function AdImagePicker({ image, onChange }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("image", file);
      const data = await api.upload("/advertisements/upload-image", formData);
      onChange({ url: data.url, publicId: data.publicId });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium text-brand-charcoal">Ad image (optional)</label>

      {image ? (
        <div className="relative w-full max-w-xs overflow-hidden rounded-lg border border-black/10">
          <div className="relative aspect-video bg-black/5">
            <Image src={image.url} alt="" fill sizes="320px" className="object-cover" unoptimized />
          </div>
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label="Remove image"
            className="absolute right-1.5 top-1.5 flex size-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-red-600"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="flex w-full max-w-xs items-center justify-center gap-1.5 rounded-lg border border-dashed border-black/20 px-3 py-4 text-sm font-semibold text-brand-charcoal hover:bg-black/5 disabled:opacity-50"
        >
          <Upload className="size-4" aria-hidden="true" />
          {uploading ? "Uploading…" : "Upload image"}
        </button>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        hidden
        onChange={handleFileChange}
      />

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
