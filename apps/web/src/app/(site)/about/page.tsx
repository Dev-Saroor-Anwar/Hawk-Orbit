import type { Metadata } from "next";

import { PageIntro } from "@/components/page-intro";
import { TeamSection } from "@/components/team-section";
import { getTeam } from "@/lib/team";
import { pageMetadata } from "@/lib/seo";

const intro = "Who we are, our story, our mission and vision, and the philosophy behind how we work.";

export const metadata: Metadata = pageMetadata({
  title: "About Us: Our Story, Mission and Vision",
  description:
    "Learn who Hawk Orbit is, why we started, and our mission to make practical education and digital skills reachable for learners who face financial barriers.",
  path: "/about",
});

export default async function Page() {
  const team = await getTeam();

  return (
    <>
      <PageIntro eyebrow="About Us" title="Financial circumstances should never be a barrier to education." intro={intro} />
      <TeamSection members={team} eyebrow="Our team" title="Meet the team." />
    </>
  );
}
