// Where the website keeps its page cache (see do-incremental-cache.ts): a Durable Object
// with its own SQLite database. Unlike R2, this is part of Cloudflare's free Workers plan
// without a card, and Wrangler creates it on deploy, so there is nothing to set up.
// Exported by custom-worker.ts; bundled by Wrangler, so it is left out of tsconfig.json.
import { DurableObject } from "cloudflare:workers";

export type StoredEntry = { value: string; modified: number };

export class CacheStore extends DurableObject {
  private build = "";

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    ctx.storage.sql.exec(
      `CREATE TABLE IF NOT EXISTS entries (
         key TEXT PRIMARY KEY, build TEXT NOT NULL, value TEXT NOT NULL, modified INTEGER NOT NULL
       )`,
    );
  }

  read(key: string): StoredEntry | null {
    const rows = this.ctx.storage.sql
      .exec<{ value: string; modified: number }>("SELECT value, modified FROM entries WHERE key = ?", key)
      .toArray();
    return rows[0] ?? null;
  }

  write(key: string, build: string, value: string, modified: number): void {
    // A new deploy makes every older page useless, so the first write of a build clears them
    // and the database stays far below the free 5 GB.
    if (build !== this.build) {
      this.ctx.storage.sql.exec("DELETE FROM entries WHERE build != ?", build);
      this.build = build;
    }
    this.ctx.storage.sql.exec(
      "INSERT OR REPLACE INTO entries (key, build, value, modified) VALUES (?, ?, ?, ?)",
      key,
      build,
      value,
      modified,
    );
  }

  remove(key: string): void {
    this.ctx.storage.sql.exec("DELETE FROM entries WHERE key = ?", key);
  }
}
