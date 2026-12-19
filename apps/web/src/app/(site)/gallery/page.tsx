import type { Metadata } from "next";

import { PageIntro } from "@/components/page-intro";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Classroom sessions, workshops, student projects and the people behind Hawk Orbit.",
};

export default function Page() {
  return <PageIntro eyebrow="Gallery" title="Moments from our work." intro="Classroom sessions, workshops, student projects and the people behind Hawk Orbit." />;
}
