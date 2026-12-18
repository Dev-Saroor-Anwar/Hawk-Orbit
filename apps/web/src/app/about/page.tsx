import type { Metadata } from "next";

import { PageIntro } from "@/components/page-intro";

export const metadata: Metadata = {
  title: "About Us",
  description: "Who we are, our story, our mission and vision, and the philosophy behind how we work.",
};

export default function Page() {
  return <PageIntro eyebrow="About Us" title="Financial circumstances should never be a barrier to education." intro="Who we are, our story, our mission and vision, and the philosophy behind how we work." />;
}
