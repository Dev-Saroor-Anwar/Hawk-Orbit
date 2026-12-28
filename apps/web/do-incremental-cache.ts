import type { IncrementalCache } from "@opennextjs/aws/types/overrides.js";
import { getCloudflareContext } from "@opennextjs/cloudflare";


// The page and data cache for Next.js on Cloudflare (used in open-next.config.ts), kept in
// the CacheStore Durable Object. OpenNext's own caches need R2, which asks for a card even
// on the free plan, or KV, whose free plan allows only 1,000 writes a day.

type Entry = Awaited<ReturnType<IncrementalCache["get"]>>;

type StoredEntry = { value: string; modified: number };
// The methods of CacheStore in cache-store.ts, called through its binding.
type StoreStub = {
  read(key: string): Promise<StoredEntry | null>;
  write(key: string, build: string, value: string, modified: number): Promise<void>;
  remove(key: string): Promise<void>;
};
type Namespace = { idFromName(name: string): unknown; get(id: unknown): unknown };
type Env = { NEXT_INC_CACHE_DO?: Namespace };

const BINDING = "NEXT_INC_CACHE_DO";
// SQLite in a Durable Object holds at most 2 MB in one value.
const MAX_VALUE_LENGTH = 1_900_000;
// Each copy of the Worker remembers recent entries briefly, so a busy page doesn't ask the
// Durable Object (100,000 requests a day on the free plan) on every visit.
const MEMORY_MS = 30_000;
const MEMORY_ENTRIES = 200;
const memory = new Map<string, { entry: Entry; until: number }>();

function store(): StoreStub | null {
  const namespace = (getCloudflareContext().env as unknown as Env)[BINDING];
  if (!namespace) return null;
  return namespace.get(namespace.idFromName("cache")) as StoreStub;
}

function build(): string {
  return process.env.OPEN_NEXT_BUILD_ID ?? "build";
}

function cacheKey(key: string, cacheType: string | undefined): string {
  return `${build()}/${cacheType ?? "cache"}/${key}`;
}

function remember(key: string, entry: Entry): void {
  memory.delete(key);
  memory.set(key, { entry, until: Date.now() + MEMORY_MS });
  if (memory.size > MEMORY_ENTRIES) memory.delete(memory.keys().next().value as string);
}

const doIncrementalCache: IncrementalCache = {
  name: "hawk-orbit-do-incremental-cache",

  async get(key, cacheType) {
    const id = cacheKey(key, cacheType);
    const known = memory.get(id);
    if (known && known.until > Date.now()) return known.entry as never;
    const stub = store();
    if (!stub) return null;
    try {
      const stored = await stub.read(id);
      const entry = stored ? ({ value: JSON.parse(stored.value), lastModified: stored.modified } as Entry) : null;
      if (entry) remember(id, entry);
      return entry as never;
    } catch (error) {
      console.error("Page cache read failed:", error);
      return null;
    }
  },

  async set(key, value, cacheType) {
    const id = cacheKey(key, cacheType);
    const stub = store();
    if (!stub) return;
    const text = JSON.stringify(value);
    if (text.length > MAX_VALUE_LENGTH) {
      console.error(`Page cache: ${key} is too large to keep (${text.length} characters).`);
      return;
    }
    // `Date.now()` is the time of the last I/O in a Worker, close enough here.
    const modified = Date.now();
    try {
      await stub.write(id, build(), text, modified);
      remember(id, { value, lastModified: modified } as Entry);
    } catch (error) {
      console.error("Page cache write failed:", error);
    }
  },

  async delete(key) {
    const id = cacheKey(key, "cache");
    memory.delete(id);
    try {
      await store()?.remove(id);
    } catch (error) {
      console.error("Page cache delete failed:", error);
    }
  },
};

export default doIncrementalCache;
