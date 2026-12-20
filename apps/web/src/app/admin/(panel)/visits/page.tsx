import type { Metadata } from "next";

import { VisitInsightsView } from "@/components/admin/visit-insights";

export const metadata: Metadata = { title: "Visits" };

export default function AdminVisitsPage() {
  return <VisitInsightsView />;
}
