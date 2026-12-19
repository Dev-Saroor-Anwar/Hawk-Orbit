import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { EditAlbum } from "@/components/admin/albums/edit-album";

export const metadata: Metadata = { title: "Edit album" };

async function EditFromParams({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const albumId = Number(id);
  if (!Number.isInteger(albumId) || albumId <= 0) notFound();
  return <EditAlbum id={albumId} />;
}

export default function EditAlbumPage({ params }: PageProps<"/admin/albums/[id]">) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-6xl text-ink-muted">Loading…</p>}>
      <EditFromParams params={params} />
    </Suspense>
  );
}
