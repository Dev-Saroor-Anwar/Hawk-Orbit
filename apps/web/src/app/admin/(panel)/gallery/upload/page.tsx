import type { Metadata } from "next";

import { UploadPhotos } from "@/components/admin/gallery/upload-photos";

export const metadata: Metadata = { title: "Upload photos" };

export default function UploadPhotosPage() {
  return <UploadPhotos />;
}
