// The Cloudflare Worker entry point: the website built by OpenNext, the files of private
// storage buckets (storage-proxy.ts), and a timer that keeps a free-plan API awake.
// See README > Deploying.
// Bundled by Wrangler after `opennextjs-cloudflare build`, so it is left out of tsconfig.json.
import { default as handler } from "./.open-next/worker.js";
import { serveStorage, type StorageEnv } from "./storage-proxy";

type Env = StorageEnv & { API_ORIGIN?: string };
type ScheduledContext = { waitUntil(promise: Promise<unknown>): void };

const worker = {
  async fetch(request: Request, env: Env, ctx: ScheduledContext) {
    return (await serveStorage(request, env)) ?? handler.fetch(request, env, ctx);
  },

  /**
   * Runs on the cron schedule in wrangler.jsonc. Free API hosts such as Render's free plan
   * fall asleep after 15 minutes without a request and take about a minute to wake, which
   * would slow pages, sign-in and payments. /health doesn't touch the database, so this
   * keeps only the API awake and lets the database sleep when nobody is using the site.
   */
  async scheduled(_event: unknown, env: Env, ctx: ScheduledContext) {
    const origin = env.API_ORIGIN?.replace(/\/$/, "");
    if (!origin) return;
    ctx.waitUntil(
      fetch(`${origin}/health`, { headers: { "user-agent": "hawk-orbit-keep-awake" } }).catch((error) => {
        console.error("Keep-awake ping to the API failed:", error);
      }),
    );
  },
};

export default worker;

// The cache refresh queue lives in the generated worker; Cloudflare needs it exported here.
export { DOQueueHandler } from "./.open-next/worker.js";
// The page cache (cache-store.ts).
export { CacheStore } from "./cache-store";
