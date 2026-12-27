import { adminApi, ApiError } from "./admin-api";
import type { Job } from "./api";

type Follower = { onProgress?: (job: Job) => void; resolve: (job: Job) => void; reject: (error: unknown) => void };

const followers = new Map<string, Follower[]>();
const FIRST_WAIT_MS = 700;
const LONGEST_WAIT_MS = 5000;
// The API answers about this many jobs at once.
const MAX_IDS = 100;
let checking = false;

function settle(id: string, act: (follower: Follower) => void) {
  const waiting = followers.get(id) ?? [];
  followers.delete(id);
  waiting.forEach(act);
}

/** Asks about every followed job in one request, less and less often while nothing changes. */
async function check() {
  checking = true;
  let wait = FIRST_WAIT_MS;
  let failures = 0;
  while (followers.size > 0) {
    await new Promise((resolve) => setTimeout(resolve, wait));
    wait = Math.min(wait * 1.3, LONGEST_WAIT_MS);
    const ids = [...followers.keys()].slice(0, MAX_IDS);
    try {
      const jobs = new Map((await adminApi.getJobs(ids)).map((job) => [job.id, job]));
      failures = 0;
      for (const id of ids) {
        const job = jobs.get(id);
        if (!job) settle(id, (follower) => follower.reject(new Error("This job no longer exists.")));
        else if (job.status === "done" || job.status === "failed") {
          settle(id, (follower) => follower.resolve(job));
          wait = FIRST_WAIT_MS;
        } else followers.get(id)?.forEach((follower) => follower.onProgress?.(job));
      }
    } catch (error) {
      failures += 1;
      // The jobs go on without us, so a short outage shouldn't look like a failure.
      const lasting = error instanceof ApiError && [401, 403].includes(error.status);
      if (lasting || failures >= 5) ids.forEach((id) => settle(id, (follower) => follower.reject(error)));
    }
  }
  checking = false;
}

/** Resolves when a background job is done or has failed for good. */
export function waitForJob(id: string, onProgress?: (job: Job) => void): Promise<Job> {
  return new Promise((resolve, reject) => {
    followers.set(id, [...(followers.get(id) ?? []), { onProgress, resolve, reject }]);
    if (!checking) void check();
  });
}
