export function SectionHeading({
  eyebrow,
  title,
  intro,
  light = false,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  light?: boolean;
}) {
  return (
    <div className="max-w-2xl">
      <p className={`text-sm font-semibold tracking-wide uppercase ${light ? "text-sky-100" : "text-sky-600"}`}>
        {eyebrow}
      </p>
      <h2
        className={`mt-3 font-display text-3xl leading-tight font-extrabold tracking-tight sm:text-4xl ${light ? "text-white" : "text-navy-900"}`}
      >
        {title}
      </h2>
      {intro ? (
        <p className={`mt-4 text-lg leading-relaxed ${light ? "text-white/80" : "text-ink-muted"}`}>{intro}</p>
      ) : null}
    </div>
  );
}
