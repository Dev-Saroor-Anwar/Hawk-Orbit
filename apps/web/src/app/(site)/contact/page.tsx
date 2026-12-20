import type { Metadata } from "next";

import { PageIntro } from "@/components/page-intro";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Contact Us",
  description:
    "Get in touch with Hawk Orbit about joining a programme, volunteering, mentoring or partnering with us. We read every message and reply as soon as we can.",
  path: "/contact",
});

export default function Page() {
  return <PageIntro eyebrow="Contact" title="Talk to us." intro="General enquiries, partnerships and anything else. We will get back to you." />;
}
