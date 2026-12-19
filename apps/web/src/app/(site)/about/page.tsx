import type { Metadata } from "next";

import { PageIntro } from "@/components/page-intro";
import { TeamSection } from "@/components/team-section";
import { getTeam } from "@/lib/team";

const intro = "Who we are, our story, our mission and vision, and the philosophy behind how we work.";

export const metadata: Metadata = {
  title: "About Us",
  description: intro,
};

export default async function Page() {
  const team = await getTeam();

  return (
    <>
      <PageIntro eyebrow="About Us" title="Financial circumstances should never be a barrier to education." intro={intro} />
      <TeamSection members={team} eyebrow="Our team" title="Meet the team." />
    </>
  );
}
