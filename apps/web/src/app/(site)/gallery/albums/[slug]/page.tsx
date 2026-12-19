import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Container } from "@/components/container";
import { GalleryBrowser } from "@/components/gallery/gallery-browser";
import { formatDate } from "@/lib/api";
import { getGalleryAlbum } from "@/lib/gallery";

export async function generateMetadata({ params }: PageProps<"/gallery/albums/[slug]">): Promise<Metadata> {
  const album = await getGalleryAlbum((await params).slug);
  if (!album) return { title: "Album not found" };
  return { title: `${album.title} · Gallery`, description: album.description || undefined };
}

async function Album({ params }: { params: Promise<{ slug: string }> }) {
  const album = await getGalleryAlbum((await params).slug);
  if (!album) notFound();
  const date = formatDate(album.event_date);
  const count = `${album.photos.length} ${album.photos.length === 1 ? "photo" : "photos"}`;

  return (
    <>
      <section className="border-b border-navy-900/10 bg-sky-50">
        <Container className="py-16 sm:py-24">
          <Link href="/gallery" className="text-sm font-semibold text-sky-600 hover:text-navy-900">
            ← Gallery
          </Link>
          <h1 className="mt-4 max-w-3xl font-display text-4xl leading-tight font-extrabold tracking-tight text-navy-900 sm:text-5xl">
            {album.title}
          </h1>
          <p className="mt-3 text-ink-muted">{[date, count].filter(Boolean).join(" · ")}</p>
          {album.description ? (
            <p className="mt-5 max-w-2xl text-lg leading-relaxed whitespace-pre-line text-ink-muted">{album.description}</p>
          ) : null}
        </Container>
      </section>
      <section>
        <Container className="py-16 sm:py-20">
          <GalleryBrowser photos={album.photos} categories={[]} />
        </Container>
      </section>
    </>
  );
}

export default function AlbumPage({ params }: PageProps<"/gallery/albums/[slug]">) {
  return (
    <Suspense fallback={<Container className="py-24 text-ink-muted">Loading album…</Container>}>
      <Album params={params} />
    </Suspense>
  );
}
