import type { Metadata } from "next";

import { JobsAdmin } from "@/components/admin/jobs-admin";

export const metadata: Metadata = { title: "Background jobs" };

export default function JobsPage() {
  return <JobsAdmin />;
}
