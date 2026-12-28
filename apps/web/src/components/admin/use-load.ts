"use client";

import { useCallback, useEffect, useState } from "react";

import { errorMessage } from "@/lib/admin-api";

type Loaded<T> = { load: () => Promise<T>; attempt: number; data: T | null; error: string | null };

/**
 * Loads something for a page of the admin panel. ``load`` has to stay the same function until
 * something else should be loaded. What was loaded before stays up meanwhile, with ``busy`` set.
 */
export function useLoad<T>(load: () => Promise<T>, fallback: string) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<Loaded<T> | null>(null);

  useEffect(() => {
    let cancelled = false;
    load()
      .then((data) => {
        if (!cancelled) setState({ load, attempt, data, error: null });
      })
      .catch((err) => {
        if (!cancelled) setState((before) => ({ load, attempt, data: before?.data ?? null, error: errorMessage(err, fallback) }));
      });
    return () => {
      cancelled = true;
    };
  }, [load, attempt, fallback]);

  const current = state?.load === load && state.attempt === attempt;
  const reload = useCallback(() => setAttempt((number) => number + 1), []);
  const setData = useCallback((change: (data: T) => T) => {
    setState((before) => (before?.data ? { ...before, data: change(before.data) } : before));
  }, []);
  return { data: state?.data ?? null, error: current ? state.error : null, busy: !current, reload, setData };
}
