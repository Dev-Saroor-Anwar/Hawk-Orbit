import type { Metadata } from "next";

import { CategoriesAdmin } from "@/components/admin/gallery/categories-admin";

export const metadata: Metadata = { title: "Gallery categories" };

export default function GalleryCategoriesPage() {
  return <CategoriesAdmin />;
}
