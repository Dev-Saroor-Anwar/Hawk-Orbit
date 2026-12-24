/**
 * Which seconds of an uploaded lecture a student has played, kept in their browser so
 * they can stop and finish later. A lecture counts as watched once all of it has played,
 * not when someone drags the slider to the end.
 */

const PREFIX = "hawk-orbit-watched-";
/** Seconds that may be missing, for rounding and short stalls. */
const TOLERANCE_SECONDS = 3;

export type WatchRecord = {
  /** Marks everything played between two moments as watched. */
  add: (from: number, to: number) => void;
  /** The first moment that hasn't played yet, or null if the whole video has. */
  firstGap: (duration: number) => number | null;
  save: () => void;
  clear: () => void;
};

const open = new Map<number, WatchRecord>();

/** The record for a lecture. Everyone who opens it while the page is open shares it. */
export function openWatchRecord(lessonId: number): WatchRecord {
  const existing = open.get(lessonId);
  if (existing) return existing;
  const record = createRecord(PREFIX + lessonId);
  open.set(lessonId, record);
  return record;
}

function createRecord(key: string): WatchRecord {
  let seconds: string[] = [];
  try {
    seconds = [...(localStorage.getItem(key) ?? "")];
  } catch {
    // Without storage, the record lasts until the page closes.
  }
  return {
    add(from, to) {
      for (let second = Math.floor(from); second <= Math.floor(to); second++) seconds[second] = "1";
    },
    firstGap(duration) {
      const total = Math.floor(duration);
      let missing = 0;
      let first: number | null = null;
      for (let second = 0; second < total; second++) {
        if (seconds[second] === "1") continue;
        missing++;
        first ??= second;
      }
      return missing > Math.min(TOLERANCE_SECONDS, total / 10) ? first : null;
    },
    save() {
      if (seconds.length === 0) return;
      try {
        localStorage.setItem(key, Array.from(seconds, (value) => value ?? "0").join(""));
      } catch {
        // Storage is full or turned off.
      }
    },
    clear() {
      seconds = [];
      try {
        localStorage.removeItem(key);
      } catch {
        // Nothing was stored.
      }
    },
  };
}

/** Removes every record, when a student signs out of a shared computer. */
export function forgetWatched(): void {
  open.clear();
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key);
  } catch {
    // Nothing was stored.
  }
}
