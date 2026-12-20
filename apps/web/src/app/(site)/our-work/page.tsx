import type { Metadata } from "next";

import { PageIntro } from "@/components/page-intro";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Our Work and Impact",
  description:
    "See what Hawk Orbit has done so far: the Founding Batch 2026, the skills our learners gained, photographs from our sessions and the outcomes that followed.",
  path: "/our-work",
});

export default function Page() {
  return <PageIntro eyebrow="Our Work" title="The programmes, workshops and activities we have run." intro="A record of what Hawk Orbit has done, with photographs, outcomes and what learners took away." />;
}
