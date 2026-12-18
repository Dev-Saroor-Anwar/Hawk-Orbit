import type { Metadata } from "next";

import { PageIntro } from "@/components/page-intro";

export const metadata: Metadata = {
  title: "Contact",
  description: "General enquiries, partnerships and anything else. We will get back to you.",
};

export default function Page() {
  return <PageIntro eyebrow="Contact" title="Talk to us." intro="General enquiries, partnerships and anything else. We will get back to you." />;
}
