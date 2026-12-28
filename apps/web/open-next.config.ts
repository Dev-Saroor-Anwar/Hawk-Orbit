import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";

import doIncrementalCache from "./do-incremental-cache";

// Settings for running the website on Cloudflare Workers (see wrangler.jsonc).
export default defineCloudflareConfig({
  incrementalCache: doIncrementalCache,
  queue: doQueue,
});
