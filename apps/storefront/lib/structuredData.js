import { siteConfig } from "@/lib/mock-data/site-config";

// Shared pieces for the schema.org JSON-LD blocks emitted by the root layout,
// blog posts and product pages, so the store's phone number is defined once
// (siteConfig.phoneHref) and every page's schema stays in sync with the
// visible number.

// E.164 form of the store phone (e.g. "+18329607923") — the format schema.org
// / Google recommend for `telephone`.
export function getStorePhone() {
  return siteConfig.phoneHref.replace(/^tel:/, "");
}

// Minimal Organization node carrying the phone. Shares its @id with the full
// Organization node in app/layout.js so consumers merge them into one entity.
export function buildOrganizationNode(siteUrl) {
  return {
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    name: `${siteConfig.brandName} ${siteConfig.brandSubtitle}`,
    url: siteUrl,
    telephone: getStorePhone(),
  };
}
