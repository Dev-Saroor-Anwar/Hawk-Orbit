"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";

import { mediaUrl, type AdminCourseDetail, type CourseCategory } from "@/lib/api";

import { Field, inputClass, PrimaryButton, SecondaryButton } from "../ui";

const MAX_COVER_MB = 8;

/**
 * A course's details: title, category, texts, price, cover and whether it is live.
 * Used to create a course and to edit one. `onSave` gets the form ready to send.
 */
export function CourseForm({
  course,
  categories,
  submitLabel,
  onSave,
  onCancel,
}: {
  course?: AdminCourseDetail;
  categories: CourseCategory[];
  submitLabel: string;
  onSave: (form: FormData) => Promise<void>;
  onCancel?: () => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(mediaUrl(course?.cover_url ?? null));
  const [removeCover, setRemoveCover] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function onCoverChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_COVER_MB * 1024 * 1024) {
      setError(`The cover image must be smaller than ${MAX_COVER_MB} MB.`);
      event.target.value = "";
      return;
    }
    setError(null);
    setRemoveCover(false);
    setPreview(URL.createObjectURL(file));
  }

  function clearCover() {
    if (fileInput.current) fileInput.current.value = "";
    setPreview(null);
    setRemoveCover(Boolean(course?.cover_url));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set("is_published", form.get("is_published") ? "true" : "false");
    if (!form.get("category_id")) form.delete("category_id");
    form.set("price_inr", String(Number(form.get("price_inr") || 0)));
    form.set("access_months", String(Number(form.get("access_months") || 0)));
    form.set("renewal_price_inr", String(Number(form.get("renewal_price_inr") || 0)));
    const cover = form.get("cover");
    if (cover instanceof File && cover.size === 0) form.delete("cover");
    if (removeCover) form.set("remove_cover", "true");
    setSaving(true);
    setError(null);
    try {
      await onSave(form);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the course.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6 rounded-2xl bg-white p-6 ring-1 ring-navy-900/10 sm:p-8">
      <div className="grid items-start gap-6 sm:grid-cols-2">
        <Field label="Course title" htmlFor="title">
          <input id="title" name="title" required maxLength={150} defaultValue={course?.title} className={inputClass} />
        </Field>
        <Field label="Category" htmlFor="category_id" optional hint="Add categories from the Course categories page.">
          <select id="category_id" name="category_id" defaultValue={course?.category_id ?? ""} className={inputClass}>
            <option value="">No category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Short summary" htmlFor="summary" optional hint="One or two sentences, shown on the course card. Up to 300 characters.">
        <textarea id="summary" name="summary" rows={2} maxLength={300} defaultValue={course?.summary} className={inputClass} />
      </Field>
      <Field
        label="What students learn"
        htmlFor="outcome"
        optional
        hint="Printed on the certificate, up to 200 characters. Leave empty to print the short summary. Certificates already issued don't change."
      >
        <textarea id="outcome" name="outcome" rows={2} maxLength={200} defaultValue={course?.outcome} className={inputClass} />
      </Field>
      <Field label="About this course" htmlFor="description" optional hint="Shown on the course page. Leave a blank line between paragraphs.">
        <textarea id="description" name="description" rows={7} maxLength={10000} defaultValue={course?.description} className={inputClass} />
      </Field>
      <div className="grid items-start gap-6 sm:grid-cols-3">
        <Field label="Instructor" htmlFor="instructor" optional>
          <input id="instructor" name="instructor" maxLength={120} defaultValue={course?.instructor} className={inputClass} />
        </Field>
        <Field label="Level" htmlFor="level" optional hint="For example: Beginner">
          <input id="level" name="level" maxLength={40} defaultValue={course?.level} list="course-levels" className={inputClass} />
          <datalist id="course-levels">
            <option value="Beginner" />
            <option value="Intermediate" />
            <option value="Advanced" />
          </datalist>
        </Field>
        <Field label="Taught in" htmlFor="language" optional hint="For example: Hindi">
          <input id="language" name="language" maxLength={40} defaultValue={course?.language} list="course-languages" className={inputClass} />
          <datalist id="course-languages">
            <option value="Hindi" />
            <option value="English" />
            <option value="Hindi and English" />
          </datalist>
        </Field>
      </div>
      <div className="grid items-start gap-6 sm:grid-cols-3">
        <Field label="Price in rupees" htmlFor="price_inr" hint="Use 0 for a free course. Paid courses are bought through Razorpay.">
          <input id="price_inr" name="price_inr" type="number" min={0} max={1000000} step={1} defaultValue={course?.price_inr ?? 0} className={inputClass} />
        </Field>
        <Field label="Order" htmlFor="sort_order" hint="Lower numbers show first.">
          <input id="sort_order" name="sort_order" type="number" min={0} defaultValue={course?.sort_order ?? 0} className={inputClass} />
        </Field>
      </div>
      <div className="grid items-start gap-6 sm:grid-cols-3">
        <Field label="Access in months" htmlFor="access_months" hint="For paid courses: how long one purchase lasts. Use 0 for no time limit. Free courses never expire.">
          <input id="access_months" name="access_months" type="number" min={0} max={120} step={1} defaultValue={course?.access_months ?? 4} className={inputClass} />
        </Field>
        <Field label="Renewal price in rupees" htmlFor="renewal_price_inr" hint="What a student pays for another period once their access ends. Progress and certificates are kept.">
          <input id="renewal_price_inr" name="renewal_price_inr" type="number" min={0} max={1000000} step={1} defaultValue={course?.renewal_price_inr ?? 50} className={inputClass} />
        </Field>
      </div>

      <fieldset className="grid gap-3">
        <legend className="text-sm font-semibold text-ink">
          Cover image <span className="font-normal text-ink-muted">(optional)</span>
        </legend>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex aspect-[16/9] w-56 items-center justify-center overflow-hidden rounded-xl bg-sky-100">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="size-full object-cover" />
            ) : (
              <span className="text-sm text-navy-900/60">No cover</span>
            )}
          </div>
          <div className="grid gap-2">
            <label htmlFor="cover" className="text-sm text-ink-muted">
              JPG, PNG or WebP, up to {MAX_COVER_MB} MB. A wide 16:9 image works best.
            </label>
            <input ref={fileInput} id="cover" name="cover" type="file" accept="image/jpeg,image/png,image/webp" onChange={onCoverChange} className="text-sm" />
            {preview ? (
              <button type="button" onClick={clearCover} className="min-h-11 justify-self-start text-sm font-semibold text-sky-600 hover:text-navy-900">
                Remove cover
              </button>
            ) : null}
          </div>
        </div>
      </fieldset>

      <label className="flex items-start gap-3">
        <input type="checkbox" name="is_published" defaultChecked={course?.is_published ?? false} className="mt-1 size-5 accent-navy-900" />
        <span>
          <span className="font-semibold text-ink">Show on the website</span>
          <span className="block text-sm text-ink-muted">Leave this off while you add lessons. Turn it on when the course is ready. If you hide a course later, students who already joined can still open it.</span>
        </span>
      </label>

      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <PrimaryButton type="submit" disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </PrimaryButton>
        {onCancel ? (
          <SecondaryButton type="button" onClick={onCancel}>
            Cancel
          </SecondaryButton>
        ) : null}
      </div>
    </form>
  );
}
