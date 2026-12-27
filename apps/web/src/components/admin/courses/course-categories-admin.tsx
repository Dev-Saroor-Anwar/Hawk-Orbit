"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { adminApi } from "@/lib/admin-api";
import type { CourseCategory } from "@/lib/api";

import { LoadError, RowsSkeleton } from "../loading";
import { DangerButton, inputClass, PrimaryButton, SecondaryButton } from "../ui";

function useCourseCategories() {
  const [categories, setCategories] = useState<CourseCategory[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(
    () =>
      adminApi
        .listCourseCategories()
        .then((result) => {
          setCategories(result);
          setError(null);
        })
        .catch((err) => setError(err instanceof Error ? err.message : "Could not load categories.")),
    [],
  );
  useEffect(() => {
    reload();
  }, [reload]);
  return { categories, error, reload };
}

function CategoryRow({ category, onChanged }: { category: CourseCategory; onChanged: (notice: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await adminApi.updateCourseCategory(category.id, new FormData(event.currentTarget));
      setEditing(false);
      onChanged("Category saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await adminApi.deleteCourseCategory(category.id);
      onChanged(`${category.name} was deleted.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete.");
      setBusy(false);
    }
  }

  if (editing) {
    return (
      <li className="rounded-2xl bg-white p-4 ring-1 ring-navy-900/10">
        <form onSubmit={save} className="flex flex-wrap items-end gap-3">
          <div className="grid flex-[1_1_240px] gap-1.5">
            <label htmlFor={`name-${category.id}`} className="text-sm font-semibold text-ink">
              Name
            </label>
            <input id={`name-${category.id}`} name="name" defaultValue={category.name} required maxLength={80} className={inputClass} />
          </div>
          <div className="grid w-28 gap-1.5">
            <label htmlFor={`order-${category.id}`} className="text-sm font-semibold text-ink">
              Order
            </label>
            <input id={`order-${category.id}`} name="sort_order" type="number" min={0} defaultValue={category.sort_order} className={inputClass} />
          </div>
          <input type="hidden" name="description" value={category.description} />
          <PrimaryButton type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </PrimaryButton>
          <SecondaryButton type="button" onClick={() => setEditing(false)}>
            Cancel
          </SecondaryButton>
        </form>
        {error ? <p role="alert" className="mt-2 text-sm text-red-700">{error}</p> : null}
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center gap-4 rounded-2xl bg-white p-4 ring-1 ring-navy-900/10">
      <div className="min-w-0 flex-[1_1_220px]">
        <p className="font-semibold text-ink">{category.name}</p>
        <p className="text-sm text-ink-muted">
          {category.course_count} {category.course_count === 1 ? "course" : "courses"}
        </p>
      </div>
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-ink">
            Delete {category.name}?{category.course_count ? " Its courses are kept, without a category." : ""}
          </span>
          <DangerButton type="button" onClick={remove} disabled={busy}>
            {busy ? "Deleting…" : "Delete"}
          </DangerButton>
          <SecondaryButton type="button" onClick={() => setConfirming(false)}>
            Cancel
          </SecondaryButton>
        </div>
      ) : (
        <div className="flex gap-2">
          <SecondaryButton type="button" onClick={() => setEditing(true)} aria-label={`Rename ${category.name}`}>
            Rename
          </SecondaryButton>
          <SecondaryButton type="button" onClick={() => setConfirming(true)} aria-label={`Delete ${category.name}`}>
            Delete
          </SecondaryButton>
        </div>
      )}
      {error ? <p role="alert" className="w-full text-sm text-red-700">{error}</p> : null}
    </li>
  );
}

export function CourseCategoriesAdmin() {
  const { categories, error, reload } = useCourseCategories();
  const [notice, setNotice] = useState<string | null>(null);
  const [addError, setAddError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    form.set("sort_order", String(categories?.length ?? 0));
    setAdding(true);
    setAddError(null);
    try {
      const created = await adminApi.createCourseCategory(form);
      formElement.reset();
      setNotice(`${created.name} was added.`);
      await reload();
    } catch (err) {
      setAddError(err instanceof Error ? err.message : "Could not add the category.");
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <div>
        <Link href="/admin/courses" className="text-sm font-semibold text-sky-600 hover:text-navy-900">
          ← Courses
        </Link>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-navy-900">Course categories</h1>
        <p className="mt-1 text-ink-muted">Visitors can filter the Courses page by these. Categories with no published courses are hidden on the site.</p>
      </div>

      <form onSubmit={add} className="flex flex-wrap items-end gap-3 rounded-2xl bg-white p-5 ring-1 ring-navy-900/10">
        <div className="grid flex-[1_1_260px] gap-1.5">
          <label htmlFor="new-category" className="text-sm font-semibold text-ink">
            New category
          </label>
          <input id="new-category" name="name" required maxLength={80} placeholder="For example: Computer Basics" className={inputClass} />
        </div>
        <PrimaryButton type="submit" disabled={adding}>
          {adding ? "Adding…" : "Add category"}
        </PrimaryButton>
        {addError ? <p role="alert" className="w-full text-sm text-red-700">{addError}</p> : null}
      </form>

      <p aria-live="polite" className="text-sm text-ink-muted empty:hidden">
        {notice}
      </p>
      {error ? <LoadError message={error} onRetry={reload} /> : null}
      {categories === null && !error ? <RowsSkeleton label="Loading categories…" /> : null}
      {categories?.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-navy-900/20 bg-white p-10 text-center text-ink-muted">No categories yet. Add the first one above.</p>
      ) : null}

      <ul className="grid gap-3">
        {categories?.map((category) => (
          <CategoryRow
            key={`${category.id}-${category.name}-${category.sort_order}`}
            category={category}
            onChanged={(message) => {
              setNotice(message);
              reload();
            }}
          />
        ))}
      </ul>
    </div>
  );
}
