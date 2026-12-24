import type { Metadata } from "next";

import { SiteImagesAdmin } from "@/components/admin/site-images/site-images-admin";

export const metadata: Metadata = { title: "Site images" };

export default function SiteImagesPage() {
  return <SiteImagesAdmin />;
}
