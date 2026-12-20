import type { Metadata } from "next";
import Link from "next/link";

import { ContactForm } from "@/components/contact-form";
import { Container } from "@/components/container";
import { PageIntro } from "@/components/page-intro";
import { SocialLinks } from "@/components/social-links";
import { site } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

const intro = "General enquiries, partnerships and anything else. Send us a message and we will get back to you.";

export const metadata: Metadata = pageMetadata({
  title: "Contact Us",
  description:
    "Get in touch with Hawk Orbit about joining a programme, volunteering, mentoring or partnering with us. We read every message and reply as soon as we can.",
  path: "/contact",
});

const card =
  "rounded-2xl border border-navy-900/10 bg-paper p-6 transition duration-300 hover:-translate-y-1 hover:border-navy-900/25 shadow-card hover:shadow-card-hover";

export default function Page() {
  return (
    <>
      <PageIntro eyebrow="Contact" title="Talk to us." intro={intro} />
      <section>
        <Container className="grid gap-10 py-14 lg:grid-cols-[1fr_1.5fr] lg:py-16">
          <div className="grid content-start gap-4">
            <dl className="grid gap-4">
              {site.email ? (
                <div className={card}>
                  <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">Email</dt>
                  <dd className="mt-2">
                    <a href={`mailto:${site.email}`} className="font-display text-lg font-extrabold break-all text-navy-900 hover:text-sky-600">
                      {site.email}
                    </a>
                  </dd>
                </div>
              ) : null}
              {site.phone ? (
                <div className={card}>
                  <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">Phone</dt>
                  <dd className="mt-2">
                    <a href={site.phoneHref} className="font-display text-lg font-extrabold text-navy-900 hover:text-sky-600">
                      {site.phone}
                    </a>
                  </dd>
                </div>
              ) : null}
              {site.location ? (
                <div className={card}>
                  <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">Location</dt>
                  <dd className="mt-2 font-display text-lg font-extrabold text-navy-900">{site.location}</dd>
                </div>
              ) : null}
              <div className={card}>
                <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">Follow us</dt>
                <dd className="mt-3">
                  <SocialLinks />
                </dd>
              </div>
            </dl>
            <div className="rounded-2xl bg-navy-900 p-6 text-white shadow-photo">
              <h2 className="font-display text-lg font-extrabold">Want to join or partner with us?</h2>
              <p className="mt-2 text-white/75">
                Students, volunteers, mentors and partners each have a short application form.
              </p>
              <Link
                href="/get-involved"
                className="mt-4 inline-flex items-center gap-2 font-semibold text-sky-100 underline decoration-sky-500 underline-offset-4 hover:text-white"
              >
                Go to Get Involved <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
          <ContactForm />
        </Container>
      </section>
    </>
  );
}
