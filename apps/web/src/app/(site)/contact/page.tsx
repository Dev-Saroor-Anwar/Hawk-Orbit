import type { Metadata } from "next";

import { Container } from "@/components/container";
import { PageIntro } from "@/components/page-intro";
import { site } from "@/content/site";

const intro = "General enquiries, partnerships and anything else. We will get back to you.";

export const metadata: Metadata = {
  title: "Contact",
  description: intro,
};

export default function Page() {
  const socials = site.socials.filter((social) => social.href);

  return (
    <>
      <PageIntro eyebrow="Contact" title="Talk to us." intro={intro} />
      <section>
        <Container className="py-16 sm:py-20">
          <dl className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {site.email ? (
              <div className="rounded-2xl border border-navy-900/10 p-7">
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
              <div className="rounded-2xl border border-navy-900/10 p-7">
                <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">Phone</dt>
                <dd className="mt-3">
                  <a href={site.phoneHref} className="font-display text-xl font-extrabold text-navy-900 hover:text-sky-600">
                    {site.phone}
                  </a>
                </dd>
              </div>
            ) : null}
            {socials.length > 0 ? (
              <div className="rounded-2xl border border-navy-900/10 p-7">
                <dt className="text-sm font-semibold tracking-wide text-sky-600 uppercase">Follow us</dt>
                <dd className="mt-3">
                  <ul className="flex flex-wrap gap-x-5 gap-y-2">
                    {socials.map((social) => (
                      <li key={social.label}>
                        <a
                          href={social.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-navy-900 underline decoration-sky-500 decoration-2 underline-offset-4 hover:text-sky-600"
                        >
                          {social.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            ) : null}
          </dl>
        </Container>
      </section>
    </>
  );
}
