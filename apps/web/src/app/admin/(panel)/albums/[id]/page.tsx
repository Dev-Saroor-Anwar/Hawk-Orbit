import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { EditAlbum } from "@/components/admin/albums/edit-album";
import { FormSkeleton } from "@/components/admin/loading";

export const metadata: Metadata = { title: "Edit album" };

async function EditFromParams({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const albumId = Number(id);
  if (!Number.isInteger(albumId) || albumId <= 0) notFound();
  return <EditAlbum id={albumId} />;
}

export default function EditAlbumPage({ params }: PageProps<"/admin/albums/[id]">) {
  return (
    <Suspense fallback={<FormSkeleton label="Loading album…" width="max-w-6xl" layout="album" />}>
      <EditFromParams params={params} />
    </Suspense>
  );
}
