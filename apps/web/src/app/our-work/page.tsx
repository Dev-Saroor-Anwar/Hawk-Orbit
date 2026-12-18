import type { Metadata } from "next";

import { PageIntro } from "@/components/page-intro";

export const metadata: Metadata = {
  title: "Our Work",
  description: "A record of what Hawk Orbit has done, with photographs, outcomes and what learners took away.",
};

export default function Page() {
  return <PageIntro eyebrow="Our Work" title="The programmes, workshops and activities we have run." intro="A record of what Hawk Orbit has done, with photographs, outcomes and what learners took away." />;
}
