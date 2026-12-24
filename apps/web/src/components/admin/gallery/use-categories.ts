"use client";

import { useCallback, useEffect, useState } from "react";

import { adminApi } from "@/lib/admin-api";
import type { GalleryCategory } from "@/lib/api";

/** Loads the gallery categories for admin screens. */
export function useCategories() {
  const [categories, setCategories] = useState<GalleryCategory[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchCategories = useCallback(
    () =>
      adminApi
        .listCategories()
        .then((result) => {
          setCategories(result);
          setError(null);
        })
        .catch((err) => setError(err instanceof Error ? err.message : "Could not load categories.")),
    [],
  );

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  return { categories, error, reload: fetchCategories, setCategories };
}
