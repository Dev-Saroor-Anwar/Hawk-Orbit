import type { Metadata } from "next";

import { AlbumsAdmin } from "@/components/admin/albums/albums-admin";

export const metadata: Metadata = { title: "Albums" };

export default function AdminAlbumsPage() {
  return <AlbumsAdmin />;
}
