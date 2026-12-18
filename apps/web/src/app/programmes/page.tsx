import type { Metadata } from "next";

import { PageIntro } from "@/components/page-intro";

export const metadata: Metadata = {
  title: "Programmes",
  description: "Starting with the Digital Skills Foundation Programme for the Founding Batch 2026.",
};

export default function Page() {
  return <PageIntro eyebrow="Programmes" title="Practical programmes built around real skills." intro="Starting with the Digital Skills Foundation Programme for the Founding Batch 2026." />;
}
