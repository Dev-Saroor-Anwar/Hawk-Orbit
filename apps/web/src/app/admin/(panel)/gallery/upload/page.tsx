import type { Metadata } from "next";
import { Suspense } from "react";

import { UploadPhotos } from "@/components/admin/gallery/upload-photos";
import { FormSkeleton } from "@/components/admin/loading";

export const metadata: Metadata = { title: "Upload photos" };

export default function UploadPhotosPage() {
  return (
    <Suspense fallback={<FormSkeleton label="Loading…" width="max-w-5xl" />}>
      <UploadPhotos />
    </Suspense>
  );
}
