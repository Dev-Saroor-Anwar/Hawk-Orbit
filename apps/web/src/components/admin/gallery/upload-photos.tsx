"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";

import { adminApi, ApiError } from "@/lib/admin-api";
import { Bone, Skeleton } from "@/components/skeleton";
import { waitForJob } from "@/lib/jobs";

import { AlbumSelect } from "../albums/album-select";
import { LoadError } from "../loading";
import { Field, inputClass, PrimaryButton, SecondaryButton } from "../ui";
import { CategorySelect } from "./category-select";
import { useCategories } from "./use-categories";

const MAX_MB = 8;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

type Item = {
  key: string;
  file: File;
  preview: string;
  status: "waiting" | "uploading" | "processing" | "done" | "error";
  message?: string;
  /** Sent with the upload, so repeating it after a lost connection never adds the photo twice. */
  uploadKey: string;
};

function checkFile(file: File): string | undefined {
  if (!ACCEPTED.includes(file.type)) return "Not a JPG, PNG or WebP image";
  if (file.size > MAX_MB * 1024 * 1024) return `Larger than ${MAX_MB} MB`;
  return undefined;
}

export function UploadPhotos() {
  const { categories, error: categoriesError, reload: reloadCategories } = useCategories();
  const albumParam = Number(useSearchParams().get("album"));
  const initialAlbum = Number.isInteger(albumParam) && albumParam > 0 ? albumParam : null;
  const [albumId, setAlbumId] = useState<number | null>(initialAlbum);
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const [running, setRunning] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<Item[]>([]);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // Free the preview URLs when leaving the page.
  useEffect(() => () => itemsRef.current.forEach((item) => URL.revokeObjectURL(item.preview)), []);

  function addFiles(files: FileList | File[]) {
    const added = Array.from(files).map((file) => {
      const problem = checkFile(file);
      return {
        key: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`,
        file,
        preview: URL.createObjectURL(file),
        status: problem ? "error" : "waiting",
        message: problem,
        uploadKey: crypto.randomUUID(),
      } satisfies Item;
    });
    setItems((current) => [...current, ...added]);
  }

  function removeItem(key: string) {
    setItems((current) => {
      const item = current.find((i) => i.key === key);
      if (item) URL.revokeObjectURL(item.preview);
      return current.filter((i) => i.key !== key);
    });
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (event.dataTransfer.files.length) addFiles(event.dataTransfer.files);
  }

  function update(key: string, change: Partial<Item>) {
    setItems((current) => current.map((item) => (item.key === key ? { ...item, ...change } : item)));
  }

  /** Follows a photo's background job to its end. */
  async function follow(key: string, jobId: string) {
    try {
      const job = await waitForJob(jobId, (progress) => {
        if (progress.error) update(key, { message: "Didn’t work yet, trying again soon…" });
      });
      // Sending the photo again after this must start a new job, not return the failed one.
      if (job.status === "failed") update(key, { status: "error", message: job.error ?? "Failed", uploadKey: crypto.randomUUID() });
      else update(key, { status: "done", message: undefined });
    } catch (err) {
      update(key, { status: "error", message: err instanceof Error ? err.message : "Could not check this photo." });
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const shared = new FormData(event.currentTarget);
    shared.delete("files");
    shared.set("is_published", shared.get("is_published") ? "true" : "false");
    if (!shared.get("album_id")) shared.delete("album_id");

    setRunning(true);
    const processing: Promise<void>[] = [];
    for (const item of items.filter((i) => i.status === "waiting" || (i.status === "error" && !checkFile(i.file)))) {
      update(item.key, { status: "uploading", message: undefined });
      const data = new FormData();
      shared.forEach((value, key) => data.append(key, value));
      data.set("photo", item.file);
      try {
        const job = await adminApi.queuePhoto(data, item.uploadKey);
        update(item.key, { status: "processing" });
        processing.push(follow(item.key, job.id));
      } catch (err) {
        // Without private storage the server can't keep the photo for later, so it is processed while we wait.
        if (err instanceof ApiError && err.status === 503) {
          try {
            await adminApi.uploadPhoto(data);
            update(item.key, { status: "done" });
            continue;
          } catch (second) {
            err = second;
          }
        }
        update(item.key, { status: "error", message: err instanceof Error ? err.message : "Upload failed" });
      }
    }
    await Promise.all(processing);
    setRunning(false);
  }

  const done = items.filter((i) => i.status === "done").length;
  const failed = items.filter((i) => i.status === "error").length;
  const processing = items.filter((i) => i.status === "processing").length;
  const uploading = items.some((i) => i.status === "uploading");
  const pending = items.filter((i) => i.status === "waiting" || (i.status === "error" && !checkFile(i.file))).length;
  const finished = !running && items.length > 0 && pending === 0;

  return (
    <form onSubmit={onSubmit} className="mx-auto grid max-w-5xl gap-8">
      <div>
        <Link href={initialAlbum ? `/admin/albums/${initialAlbum}` : "/admin/gallery"} className="text-sm font-semibold text-sky-600 hover:text-navy-900">
          {initialAlbum ? "← Album" : "← Gallery"}
        </Link>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-navy-900">Upload photos</h1>
        <p className="mt-1 text-ink-muted">
          Pick a whole batch at once. The details below apply to every photo, and you can add captions one by one afterwards.
        </p>
      </div>

      <div className="grid gap-6 rounded-2xl bg-white p-6 ring-1 ring-navy-900/10 sm:grid-cols-2 sm:p-8">
        <Field label="Category" htmlFor="category_id">
          {categories ? (
            <CategorySelect id="category_id" categories={categories} />
          ) : categoriesError ? (
            <LoadError message={categoriesError} onRetry={reloadCategories} />
          ) : (
            <Skeleton label="Loading categories…">
              <Bone className="h-[46px] w-full" />
            </Skeleton>
          )}
        </Field>
        <Field label="Album" htmlFor="album_id" optional hint="For example: Day 1. Manage albums under Albums.">
          <AlbumSelect id="album_id" defaultValue={initialAlbum} onChange={setAlbumId} />
        </Field>
        <Field label="Programme" htmlFor="programme" optional hint="For example: Founding Batch 2026.">
          <input id="programme" name="programme" maxLength={120} className={inputClass} />
        </Field>
        <Field label="Date taken" htmlFor="taken_on" optional>
          <input id="taken_on" name="taken_on" type="date" className={inputClass} />
        </Field>
        <div className="flex items-start gap-3 sm:pt-7">
          <input id="is_published" name="is_published" type="checkbox" defaultChecked className="mt-1 size-5 accent-navy-900" />
          <label htmlFor="is_published" className="text-sm">
            <span className="font-semibold text-ink">Show on the website straight away</span>
            <span className="block text-ink-muted">Untick to add captions first and publish later.</span>
          </label>
        </div>
      </div>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`grid justify-items-center gap-3 rounded-2xl border-2 border-dashed p-10 text-center transition-colors ${dragging ? "border-sky-500 bg-sky-100" : "border-navy-900/20 bg-white"}`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-10 text-sky-500" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <p className="font-semibold text-ink">Drag photos here</p>
        <p className="text-sm text-ink-muted">or</p>
        <label
          htmlFor="files"
          className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-navy-900/20 px-5 text-sm font-semibold text-navy-900 hover:border-navy-900 focus-within:outline-2 focus-within:outline-sky-500"
        >
          Choose photos
          <input
            ref={fileInput}
            id="files"
            name="files"
            type="file"
            multiple
            accept={ACCEPTED.join(",")}
            className="sr-only"
            onChange={(event) => {
              if (event.target.files?.length) addFiles(event.target.files);
              event.target.value = "";
            }}
          />
        </label>
        <p className="text-sm text-ink-muted">JPG, PNG or WebP, up to {MAX_MB} MB each.</p>
      </div>

      {items.length > 0 ? (
        <section aria-labelledby="queue-heading" className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="queue-heading" className="font-display text-xl font-extrabold text-navy-900">
              {items.length} {items.length === 1 ? "photo" : "photos"} selected
            </h2>
            <p aria-live="polite" className="text-sm text-ink-muted">
              {running && uploading ? `Uploading ${done + processing + 1} of ${done + processing + pending + 1}…` : null}
              {running && !uploading && processing ? `Processing ${processing} ${processing === 1 ? "photo" : "photos"}. You can leave this page.` : null}
              {finished || (!running && done > 0) ? `${done} uploaded${failed ? `, ${failed} could not be uploaded` : ""}.` : null}
            </p>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {items.map((item) => (
              <li key={item.key} className="overflow-hidden rounded-xl bg-white ring-1 ring-navy-900/10">
                <div className="relative aspect-square bg-sky-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.preview} alt="" className={`size-full object-cover ${item.status === "uploading" || item.status === "processing" ? "opacity-50" : ""}`} />
                  {item.status === "waiting" && !running ? (
                    <button
                      type="button"
                      onClick={() => removeItem(item.key)}
                      aria-label={`Remove ${item.file.name}`}
                      className="absolute top-1 right-1 inline-flex size-9 items-center justify-center rounded-full bg-white/90 text-ink hover:bg-white"
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M6 6l12 12M18 6 6 18" />
                      </svg>
                    </button>
                  ) : null}
                </div>
                <p className="truncate px-2 pt-2 text-xs text-ink">{item.file.name}</p>
                <p
                  className={`px-2 pb-2 text-xs font-semibold ${
                    item.status === "done" ? "text-green-700" : item.status === "error" ? "text-red-700" : "text-ink-muted"
                  }`}
                >
                  {item.status === "waiting" && "Ready"}
                  {item.status === "uploading" && "Uploading…"}
                  {item.status === "processing" && (item.message ?? "Processing…")}
                  {item.status === "done" && "Uploaded"}
                  {item.status === "error" && (item.message ?? "Failed")}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <PrimaryButton type="submit" disabled={running || pending === 0}>
          {running ? (uploading ? "Uploading…" : "Processing…") : failed && pending ? "Try the failed ones again" : `Upload ${pending || ""} ${pending === 1 ? "photo" : "photos"}`.replace("  ", " ")}
        </PrimaryButton>
        {finished && done > 0 ? (
          <Link
            href={albumId ? `/admin/albums/${albumId}` : "/admin/gallery"}
            className="inline-flex min-h-11 items-center rounded-full bg-sky-100 px-5 text-sm font-semibold text-navy-900 hover:bg-sky-50"
          >
            {albumId ? "Done, go to the album" : "Done, add captions"}
          </Link>
        ) : null}
        {items.length > 0 && !running ? (
          <SecondaryButton
            type="button"
            onClick={() => {
              items.forEach((item) => URL.revokeObjectURL(item.preview));
              setItems([]);
            }}
          >
            Clear list
          </SecondaryButton>
        ) : null}
      </div>
    </form>
  );
}
