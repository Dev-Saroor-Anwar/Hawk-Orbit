"use client";

import { useEffect, useState, type FormEvent } from "react";

import { adminApi } from "@/lib/admin-api";
import { mediaUrl, type SiteImageSlot } from "@/lib/api";

import { CardsSkeleton, LoadError } from "../loading";
import { DangerButton, inputClass, SecondaryButton } from "../ui";
import { GalleryPicker } from "./gallery-picker";
import { SiteImageEditorDialog } from "./site-image-editor-dialog";

const MAX_MB = 8;
const aspectClass: Record<string, string> = {
  "4:5 portrait": "aspect-[4/5]",
  "3:4 portrait": "aspect-[3/4]",
  "1:1 square": "aspect-square",
  "4:3 landscape": "aspect-[4/3]",
};

function SlotCard({ slot, onSaved }: { slot: SiteImageSlot; onSaved: (slot: SiteImageSlot) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  // Open: the editor is showing, with a newly chosen file or the current image.
  const [editing, setEditing] = useState<{ file: File | null } | null>(null);
  const image = slot.image;
  const inputId = `file-${slot.key}`;

  async function send(data: FormData, label: string, done: string) {
    setBusy(label);
    setError(null);
    setNotice(null);
    try {
      onSaved(await adminApi.setSiteImage(slot.key, data));
      setNotice(done);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`Image must be smaller than ${MAX_MB} MB.`);
      return;
    }
    setError(null);
    setNotice(null);
    // Let the admin fit the new image to the spot's shape before it is saved.
    setEditing({ file });
  }

  function onPick(photoId: number) {
    const data = new FormData();
    data.set("gallery_photo_id", String(photoId));
    send(data, "Saving…", "Image updated. It shows on the site within a couple of minutes.");
  }

  function onAltSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send(new FormData(event.currentTarget), "Saving…", "Description saved.");
  }

  async function onRemove() {
    setBusy("Removing…");
    setError(null);
    try {
      await adminApi.clearSiteImage(slot.key);
      onSaved({ ...slot, image: null, updated_at: null });
      setNotice("Image removed. The website fills this spot with a gallery photo if there is one to spare.");
      setConfirmRemove(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the image.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <li className="flex flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-navy-900/10">
      <div className={`relative bg-sky-100 ${aspectClass[slot.aspect] ?? "aspect-[4/3]"}`}>
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={mediaUrl(image.url) ?? ""} alt={image.alt_text || slot.label} className="size-full object-cover" />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 text-navy-900/50">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-10" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <circle cx="9" cy="10" r="1.6" />
              <path d="m21 16-5-5-8 8" />
            </svg>
            <span className="text-sm font-medium">No image yet</span>
          </div>
        )}
        {busy ? (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-sm font-semibold text-navy-900">{busy}</div>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div>
          <h3 className="font-semibold text-ink">{slot.label}</h3>
          <p className="text-sm text-ink-muted">Best shape: {slot.aspect}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <label
            htmlFor={inputId}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-navy-900 px-4 text-sm font-semibold text-white hover:bg-navy-800 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-sky-500"
          >
            {image ? "Replace" : "Upload"}
            <input
              id={inputId}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={busy !== null}
              onChange={(event) => {
                onFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </label>
          <SecondaryButton type="button" onClick={() => setPicking(true)} disabled={busy !== null}>
            From gallery
          </SecondaryButton>
          {image ? (
            <SecondaryButton
              type="button"
              onClick={() => {
                setNotice(null);
                setEditing({ file: null });
              }}
              disabled={busy !== null}
            >
              Crop or rotate
            </SecondaryButton>
          ) : null}
          {image && !confirmRemove ? (
            <SecondaryButton type="button" onClick={() => setConfirmRemove(true)} disabled={busy !== null}>
              Remove
            </SecondaryButton>
          ) : null}
        </div>

        {confirmRemove ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-ink">Remove this image?</span>
            <DangerButton type="button" onClick={onRemove} disabled={busy !== null}>
              Remove
            </DangerButton>
            <SecondaryButton type="button" onClick={() => setConfirmRemove(false)}>
              Cancel
            </SecondaryButton>
          </div>
        ) : null}

        {image ? (
          <form onSubmit={onAltSubmit} className="mt-auto grid gap-1.5">
            <label htmlFor={`alt-${slot.key}`} className="text-sm font-semibold text-ink">
              Description for screen readers
            </label>
            <div className="flex gap-2">
              <input
                key={image.url}
                id={`alt-${slot.key}`}
                name="alt_text"
                defaultValue={image.alt_text}
                maxLength={250}
                placeholder="What is in the photo?"
                className={inputClass}
              />
              <SecondaryButton type="submit" disabled={busy !== null}>
                Save
              </SecondaryButton>
            </div>
          </form>
        ) : null}

        <p aria-live="polite" className="text-sm empty:hidden">
          {error ? <span className="text-red-700">{error}</span> : notice ? <span className="text-green-700">{notice}</span> : null}
        </p>
      </div>

      {editing ? (
        <SiteImageEditorDialog
          slot={slot}
          file={editing.file}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            onSaved(updated);
            setNotice("Image updated. It shows on the site within a couple of minutes.");
          }}
        />
      ) : null}
      {picking ? <GalleryPicker title={`Choose a photo for: ${slot.label}`} onPick={onPick} onClose={() => setPicking(false)} /> : null}
    </li>
  );
}

export function SiteImagesAdmin() {
  const [slots, setSlots] = useState<SiteImageSlot[] | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi
      .listSiteImages()
      .then(setSlots)
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load the image spots."));
  }, [attempt]);

  const sections: { title: string; slots: SiteImageSlot[] }[] = [];
  for (const slot of slots ?? []) {
    const title = `${slot.page} · ${slot.section}`;
    const group = sections.find((s) => s.title === title);
    if (group) group.slots.push(slot);
    else sections.push({ title, slots: [slot] });
  }

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="font-display text-3xl font-extrabold text-navy-900">Site images</h1>
      <p className="mt-1 max-w-2xl text-ink-muted">
        Choose the photos for fixed spots on the website. Upload a new image or reuse one from the gallery, then crop it to the spot&apos;s shape. Empty spots show a photo from the gallery, or a placeholder if there are too few.
      </p>

      {error ? (
        <LoadError
          className="mt-6"
          message={error}
          onRetry={() => {
            setError(null);
            setAttempt((number) => number + 1);
          }}
        />
      ) : null}
      {slots === null && !error ? (
        <CardsSkeleton label="Loading image spots…" grid="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" picture="aspect-[16/10]" className="mt-21" />
      ) : null}

      {sections.map((section) => (
        <section key={section.title} className="mt-10" aria-labelledby={`section-${section.title}`}>
          <h2 id={`section-${section.title}`} className="font-display text-xl font-extrabold text-navy-900">
            {section.title}
          </h2>
          <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {section.slots.map((slot) => (
              <SlotCard
                key={slot.key}
                slot={slot}
                onSaved={(updated) => setSlots((current) => current?.map((s) => (s.key === updated.key ? updated : s)) ?? null)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
