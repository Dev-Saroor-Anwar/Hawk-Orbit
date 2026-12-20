import type { Metadata } from "next";

import { PageIntro } from "@/components/page-intro";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbJsonLd, courseJsonLd, pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Programmes: Digital Skills Foundation Programme",
  description:
    "The Digital Skills Foundation Programme: practical sessions in social media marketing, graphic design, video editing, personal branding and freelancing.",
  path: "/programmes",
});

export default function Page() {
  return (
    <>
      <JsonLd data={courseJsonLd()} />
      <JsonLd data={breadcrumbJsonLd([{ name: "Programmes", path: "/programmes" }])} />
      <PageIntro
        eyebrow="Programmes"
        title="Practical programmes built around real skills."
        intro="Starting with the Digital Skills Foundation Programme for the Founding Batch 2026."
      />
    </>
  );
}
