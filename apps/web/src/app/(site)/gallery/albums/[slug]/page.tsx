import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Container } from "@/components/container";
import { JsonLd } from "@/components/json-ld";
import { FloatingDots } from "@/components/floating-dots";
import { OrbitRings } from "@/components/orbit-rings";
import { SectionDivider } from "@/components/section-divider";
import { GalleryBrowser } from "@/components/gallery/gallery-browser";
import { formatDate, mediaUrl, photoAlt } from "@/lib/api";
import { getGalleryAlbum } from "@/lib/gallery";
import { absoluteUrl, breadcrumbJsonLd, pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/gallery/albums/[slug]">): Promise<Metadata> {
  const album = await getGalleryAlbum((await params).slug);
  if (!album) return { title: "Album not found", robots: { index: false } };
  const date = formatDate(album.event_date);
  const count = `${album.photos.length} ${album.photos.length === 1 ? "photo" : "photos"}`;
  const description =
    album.description.slice(0, 155) ||
    `${count} from ${album.title}${date ? `, ${date}` : ""}, in the Hawk Orbit gallery.`;
  const cover = album.cover;
  return pageMetadata({
    title: `${album.title}: Photo Album`,
    description,
    path: `/gallery/albums/${album.slug}`,
    image: cover
      ? { url: mediaUrl(cover.image_url) ?? "", width: cover.width, height: cover.height, alt: photoAlt(cover) }
      : undefined,
  });
}

async function Album({ params }: { params: Promise<{ slug: string }> }) {
  const album = await getGalleryAlbum((await params).slug);
  if (!album) notFound();
  const date = formatDate(album.event_date);
  const count = `${album.photos.length} ${album.photos.length === 1 ? "photo" : "photos"}`;

  const path = `/gallery/albums/${album.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ImageGallery",
    name: album.title,
    url: absoluteUrl(path),
    ...(album.description ? { description: album.description } : {}),
    ...(album.event_date ? { dateCreated: album.event_date } : {}),
    image: album.photos.slice(0, 20).map((photo) => mediaUrl(photo.image_url)),
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <JsonLd data={breadcrumbJsonLd([{ name: "Gallery", path: "/gallery" }, { name: album.title, path }])} />
      <section className="relative overflow-hidden bg-sky-50">
        <OrbitRings className="-top-40 -right-48 size-[34rem]" />
        <FloatingDots />
        <Container className="relative py-14 sm:py-20">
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
      <SectionDivider from="bg-sky-50" to="text-paper" shape="arc" />
      <section>
        <Container className="py-12 sm:py-16">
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
