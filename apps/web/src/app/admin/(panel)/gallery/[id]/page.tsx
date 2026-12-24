import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { EditPhoto } from "@/components/admin/gallery/edit-photo";

export const metadata: Metadata = { title: "Edit photo" };

async function EditFromParams({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const photoId = Number(id);
  if (!Number.isInteger(photoId) || photoId <= 0) notFound();
  return <EditPhoto id={photoId} />;
}

export default function EditPhotoPage({ params }: PageProps<"/admin/gallery/[id]">) {
  return (
    <Suspense fallback={<p className="mx-auto max-w-5xl text-ink-muted">Loading…</p>}>
      <EditFromParams params={params} />
    </Suspense>
  );
}
