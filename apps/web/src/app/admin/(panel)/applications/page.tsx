import type { Metadata } from "next";

import { ApplicationList } from "@/components/admin/application-list";

export const metadata: Metadata = { title: "Applications" };

export default function AdminApplicationsPage() {
  return <ApplicationList />;
}
