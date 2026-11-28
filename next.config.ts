import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";

import { PAGE_PATHS } from "./src/i18n/paths";
import { localeRedirects } from "./src/i18n/redirects";

const nextConfig: NextConfig = {
  // cacheComponents / partialPrefetching are off: they rely on setTimeout behaviour that
  // Cloudflare Workers does not provide, so pages hang there (OpenNext warns about this).
  experimental: {
    // Pages live under /[lang], so a 404 outside any language needs its own page.
    globalNotFound: true,
  },
  // "/" and "/book" send visitors to their language (/en, /ja/book, …). Redirects instead of
  // a proxy, so the localized pages stay static and nothing extra runs on Cloudflare.
  async redirects() {
    return localeRedirects(PAGE_PATHS);
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

// Gives `next dev` the Cloudflare bindings from wrangler.jsonc (the local D1 database in .wrangler/).
initOpenNextCloudflareForDev();
