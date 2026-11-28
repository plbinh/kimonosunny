// Cấu hình OpenNext cho Cloudflare Workers.
// Trang không dùng ISR hay revalidate, nên trang dựng sẵn lúc build được phục vụ thẳng từ static assets.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
