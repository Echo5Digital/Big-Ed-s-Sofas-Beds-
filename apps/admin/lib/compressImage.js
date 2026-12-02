// Client-side image compression before upload to Cloudinary — a phone photo
// straight off a camera roll routinely runs 4000px+/8-12MB, which is far
// more than any storefront/admin image view ever renders at. Downscaling and
// re-encoding here cuts upload time and Cloudinary storage without touching
// the server at all. Pure <canvas>, no new dependency.
const MAX_DIMENSION = 2000;
const JPEG_QUALITY = 0.82;

// GIFs are intentionally passed through untouched: canvas.toBlob can only
// ever emit a single still frame, so "compressing" an animated GIF through
// canvas would silently flatten it to its first frame — a worse result than
// just uploading the original file as-is.
function shouldCompress(file) {
  return file.type === "image/jpeg" || file.type === "image/png" || file.type === "image/webp";
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Failed to decode image"));
    };
    img.src = url;
  });
}

// Resolves to a new File (same name, swapped extension if re-encoded to
// JPEG) ready to hand straight to the existing upload FormData path. Falls
// back to the original file untouched on any decode/encode failure or if
// compressing wouldn't actually shrink it — never blocks an upload on a
// compression bug.
async function compressImage(file) {
  if (!shouldCompress(file)) return file;

  try {
    const img = await loadImage(file);
    const scale = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.round(img.naturalWidth * scale);
    const height = Math.round(img.naturalHeight * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, width, height);

    // PNGs with transparency stay PNG (JPEG has no alpha channel and would
    // flatten transparent pixels to black); everything else re-encodes as
    // JPEG, which is both smaller and universally supported.
    const outputType = file.type === "image/png" ? "image/png" : "image/jpeg";
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, outputType, JPEG_QUALITY));
    if (!blob || blob.size >= file.size) return file;

    const newName = outputType === "image/jpeg" ? file.name.replace(/\.\w+$/, ".jpg") : file.name;
    return new File([blob], newName, { type: outputType });
  } catch {
    return file;
  }
}

async function compressImages(files) {
  return Promise.all(files.map(compressImage));
}

export { compressImage, compressImages };
