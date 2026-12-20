import type { Metadata } from "next";

import { Container } from "@/components/container";
import { PageIntro } from "@/components/page-intro";
import { SocialLinks } from "@/components/social-links";
import { site } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

const intro = "General enquiries, partnerships and anything else. We will get back to you.";

export const metadata: Metadata = pageMetadata({
  title: "Contact Us",
  description:
    "Get in touch with Hawk Orbit about joining a programme, volunteering, mentoring or partnering with us. We read every message and reply as soon as we can.",
  path: "/contact",
});

export default function Page() {
  return (
    <>
      <PageIntro eyebrow="Contact" title="Talk to us." intro={intro} />
      <section>
        <Container className="py-16 sm:py-20">
          <dl className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {site.email ? (
              <div className="rounded-2xl border border-navy-900/10 p-7 transition duration-300 hover:-translate-y-1 hover:border-navy-900/25 hover:shadow-xl hover:shadow-navy-900/10">
                <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">Email</dt>
                <dd className="mt-3">
                  <a
                    href={`mailto:${site.email}`}
                    className="font-display text-xl font-extrabold break-all text-navy-900 hover:text-sky-600"
                  >
                    {site.email}
                  </a>
                </dd>
              </div>
            ) : null}
            {site.phone ? (
              <div className="rounded-2xl border border-navy-900/10 p-7 transition duration-300 hover:-translate-y-1 hover:border-navy-900/25 hover:shadow-xl hover:shadow-navy-900/10">
                <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">Phone</dt>
                <dd className="mt-3">
                  <a href={site.phoneHref} className="font-display text-xl font-extrabold text-navy-900 hover:text-sky-600">
                    {site.phone}
                  </a>
                </dd>
              </div>
            ) : null}
            <div className="rounded-2xl border border-navy-900/10 p-7 transition duration-300 hover:-translate-y-1 hover:border-navy-900/25 hover:shadow-xl hover:shadow-navy-900/10">
              <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">Follow us</dt>
              <dd className="mt-3">
                <SocialLinks />
              </dd>
            </div>
          </dl>
        </Container>
      </section>
    </>
  );
}
