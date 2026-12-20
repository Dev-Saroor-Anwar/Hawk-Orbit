import type { Metadata } from "next";

import { PageIntro } from "@/components/page-intro";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Get Involved: Learn, Volunteer, Mentor, Partner",
  description:
    "Join Hawk Orbit as a student, volunteer, mentor or partner. There are no rigid selection criteria for students. Tell us how you would like to take part.",
  path: "/get-involved",
});

export default function Page() {
  return <PageIntro eyebrow="Get Involved" title="Become a part of Hawk Orbit." intro="Join as a student, volunteer, mentor or partner. There are no rigid selection criteria for students." />;
}
