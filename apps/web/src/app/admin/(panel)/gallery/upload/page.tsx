import type { Metadata } from "next";
import { Suspense } from "react";

import { UploadPhotos } from "@/components/admin/gallery/upload-photos";

export const metadata: Metadata = { title: "Upload photos" };

export default function UploadPhotosPage() {
  return (
    <Suspense fallback={<p className="mx-auto max-w-5xl text-ink-muted">Loading…</p>}>
      <UploadPhotos />
    </Suspense>
  );
}
