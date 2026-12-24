import type { ReactNode } from "react";

import { Container } from "./container";
import { SectionDivider } from "./section-divider";

/** The top of a page. ``aside`` fills the space beside the words on wide screens. */
export function PageIntro({
  eyebrow,
  title,
  intro,
  actions,
  aside,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  actions?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <>
      <section className="relative overflow-hidden bg-sky-50">
        <Container className={`relative py-12 sm:pb-10 ${aside ? "lg:grid lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-14" : ""}`}>
          <div>
            <p className="text-sm font-semibold tracking-wide text-sky-600 uppercase">{eyebrow}</p>
            <h1 className="mt-3 max-w-3xl font-display text-4xl leading-tight font-extrabold tracking-tight text-balance text-navy-900 sm:text-5xl">
              {title}
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-pretty text-ink-muted">{intro}</p>
            {actions ? <div className="mt-7 flex flex-wrap gap-3">{actions}</div> : null}
          </div>
          {aside ? <div className="hidden lg:block">{aside}</div> : null}
        </Container>
      </section>
      <SectionDivider from="bg-sky-50" to="text-paper" shape="arc" />
    </>
  );
}
