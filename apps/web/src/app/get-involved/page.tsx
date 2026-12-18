import type { Metadata } from "next";

import { PageIntro } from "@/components/page-intro";

export const metadata: Metadata = {
  title: "Get Involved",
  description: "Join as a student, volunteer, mentor or partner. There are no rigid selection criteria for students.",
};

export default function Page() {
  return <PageIntro eyebrow="Get Involved" title="Become a part of Hawk Orbit." intro="Join as a student, volunteer, mentor or partner. There are no rigid selection criteria for students." />;
}
