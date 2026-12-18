import { Container } from "./container";

export function PageIntro({ eyebrow, title, intro }: { eyebrow: string; title: string; intro: string }) {
  return (
    <section className="border-b border-navy-900/10 bg-sky-50">
      <Container className="py-20 sm:py-28">
        <p className="text-sm font-semibold tracking-wide text-sky-600 uppercase">{eyebrow}</p>
        <h1 className="mt-3 max-w-3xl font-display text-4xl leading-tight font-extrabold tracking-tight text-navy-900 sm:text-5xl">
          {title}
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-muted">{intro}</p>
      </Container>
    </section>
  );
}
