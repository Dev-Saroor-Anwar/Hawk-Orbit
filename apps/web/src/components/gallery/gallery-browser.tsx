"use client";

import { useRef, useState } from "react";

import { formatDate, mediaUrl, photoAlt, type GalleryCategory, type GalleryPhoto } from "@/lib/api";

import { Lightbox } from "./lightbox";

/** The gallery's wording in the page's language. Placeholders such as {count} are filled in here. */
export type GalleryLabels = {
  filterLabel: string;
  all: string;
  showing: string;
  openPhoto: string;
  photo: string;
  photos: string;
  photoFrom: string;
  close: string;
  previous: string;
  next: string;
  position: string;
  dateLocale: string;
};

export function GalleryBrowser({
  photos,
  categories,
  labels,
}: {
  photos: GalleryPhoto[];
  categories: GalleryCategory[];
  labels: GalleryLabels;
}) {
  const [active, setActive] = useState<string>("all");
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const filterButtons = useRef(new Map<string, HTMLButtonElement>());

  // "All" shows one photo per category, which opens that category. Photos without a
  // category have no filter of their own, so they are still listed one by one.
  const covers =
    active === "all"
      ? categories.flatMap((category) => {
          const cover = photos.find((photo) => photo.category?.slug === category.slug);
          return cover ? [{ category, cover }] : [];
        })
      : [];
  const covered = new Set(covers.map(({ category }) => category.slug));
  const visible = photos.filter((photo) =>
    active === "all" ? !photo.category || !covered.has(photo.category.slug) : photo.category?.slug === active,
  );
  const shownCount = covers.length + visible.length;
  const filters = [{ slug: "all", name: labels.all, photo_count: photos.length }, ...categories];

  function openCategory(slug: string) {
    setActive(slug);
    // The tapped photo is about to go away, so move focus to the category's filter button.
    const button = filterButtons.current.get(slug);
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: "nearest" });
  }

  return (
    <>
      {categories.length > 0 ? (
        <div role="group" aria-label={labels.filterLabel} className="flex flex-wrap gap-2">
          {filters.map((category) => (
            <button
              key={category.slug}
              ref={(button) => {
                if (button) filterButtons.current.set(category.slug, button);
                else filterButtons.current.delete(category.slug);
              }}
              type="button"
              aria-pressed={active === category.slug}
              onClick={() => setActive(category.slug)}
              className="min-h-11 scroll-mt-32 rounded-full border border-navy-900/15 px-4 text-sm font-medium text-ink-muted transition hover:border-navy-900 hover:text-navy-900 active:scale-95 aria-pressed:border-navy-900 aria-pressed:bg-navy-900 aria-pressed:text-white"
            >
              {category.name} <span className="opacity-70">{category.photo_count}</span>
            </button>
          ))}
        </div>
      ) : null}

      <p className="sr-only" aria-live="polite">
        {labels.showing.replace("{count}", `${shownCount} ${shownCount === 1 ? labels.photo : labels.photos}`)}
      </p>

      <ul className={`${categories.length > 0 ? "mt-10" : ""} columns-1 gap-5 sm:columns-2 lg:columns-3`}>
        {covers.map(({ category, cover }) => (
          <li key={`category-${category.slug}`} className="mb-5 break-inside-avoid">
            <button
              type="button"
              onClick={() => openCategory(category.slug)}
              className="group block w-full rounded-2xl text-left transition duration-300 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
            >
              <span className="block overflow-hidden rounded-2xl bg-sky-100 shadow-photo transition duration-300 group-hover:shadow-card-hover">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={mediaUrl(cover.thumb_url) ?? ""}
                  alt=""
                  width={cover.thumb_width}
                  height={cover.thumb_height}
                  loading="lazy"
                  decoding="async"
                  className="h-auto w-full transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </span>
              <span className="mt-3 block font-semibold text-ink">{category.name}</span>
              <span className="block text-sm text-ink-muted">
                {category.photo_count} {category.photo_count === 1 ? labels.photo : labels.photos}
              </span>
            </button>
          </li>
        ))}
        {visible.map((photo, index) => {
          const meta = [photo.category?.name, formatDate(photo.taken_on, labels.dateLocale)].filter(Boolean).join(" · ");
          return (
            <li key={photo.id} className="mb-5 break-inside-avoid">
              <figure>
                <button
                  type="button"
                  onClick={(event) => {
                    opener.current = event.currentTarget;
                    setOpenIndex(index);
                  }}
                  className="group block w-full overflow-hidden rounded-2xl bg-sky-100 shadow-photo transition duration-300 hover:shadow-card-hover active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
                  aria-label={labels.openPhoto.replace("{name}", photo.caption || photoAlt(photo, labels.photoFrom))}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={mediaUrl(photo.thumb_url) ?? ""}
                    alt={photoAlt(photo, labels.photoFrom)}
                    width={photo.thumb_width}
                    height={photo.thumb_height}
                    loading="lazy"
                    decoding="async"
                    className="h-auto w-full transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </button>
                {photo.caption || meta ? (
                  <figcaption className="mt-3">
                    {photo.caption ? <span className="block font-semibold text-ink">{photo.caption}</span> : null}
                    {meta ? <span className="block text-sm text-ink-muted">{meta}</span> : null}
                  </figcaption>
                ) : null}
              </figure>
            </li>
          );
        })}
      </ul>

      {openIndex !== null && visible[openIndex] ? (
        <Lightbox
          photos={visible}
          labels={labels}
          index={openIndex}
          onIndexChange={setOpenIndex}
          onClose={() => {
            setOpenIndex(null);
            opener.current?.focus();
          }}
        />
      ) : null}
    </>
  );
}
