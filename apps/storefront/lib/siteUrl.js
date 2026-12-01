// The real production domain, used for canonical URLs, metadataBase, and
// structured data so they point at the live indexed site (bigedssofasandbeds.com)
// rather than a preview/Vercel-generated URL. Preview/dev deploys still fall
// back to the Vercel-assigned host or localhost so links in those
// environments remain self-consistent:
// - VERCEL_PROJECT_PRODUCTION_URL / VERCEL_URL: Vercel-set at build/runtime.
// Falls back to localhost for local dev.
const PRODUCTION_SITE_URL = "https://www.bigedssofasandbeds.com";

export function getSiteUrl() {
  if (process.env.VERCEL_ENV === "production") return PRODUCTION_SITE_URL;
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (host) return `https://${host}`;
  return "http://localhost:3000";
}
