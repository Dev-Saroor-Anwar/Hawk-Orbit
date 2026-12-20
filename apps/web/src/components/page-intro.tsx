import { Container } from "./container";
import { OrbitRings } from "./orbit-rings";
import { SectionDivider } from "./section-divider";

export function PageIntro({ eyebrow, title, intro }: { eyebrow: string; title: string; intro: string }) {
  return (
    <>
    <section className="relative overflow-hidden bg-sky-50">
      <OrbitRings className="-top-40 -right-48 size-[34rem]" />
      <Container className="relative py-14 sm:py-20">
        <p className="text-sm font-semibold tracking-wide text-sky-600 uppercase">{eyebrow}</p>
        <h1 className="mt-3 max-w-3xl font-display text-4xl leading-tight font-extrabold tracking-tight text-navy-900 sm:text-5xl">
          {title}
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-muted">{intro}</p>
      </Container>
    </section>
    <SectionDivider from="bg-sky-50" to="text-paper" shape="arc" />
    </>
  );
}
