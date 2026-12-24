import type { CourseText } from "./types";

/** How taking a course works, from the free preview to the certificate. */
export function CourseSteps({ steps }: { steps: CourseText["list"]["steps"] }) {
  return (
    <ol className="border-l border-navy-900/10 pl-10">
      {steps.map((step, index) => (
        <li key={step.title} className="group relative flex gap-5 pb-6 last:pb-0">
          <span
            aria-hidden="true"
            className="absolute top-11 bottom-1 left-5 w-0.5 -translate-x-1/2 rounded-full bg-sky-500/40 group-last:hidden"
          />
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-navy-900 font-display font-extrabold text-white">
            {index + 1}
          </span>
          <div className="pt-1.5">
            <p className="font-display text-lg font-extrabold text-navy-900">{step.title}</p>
            <p className="mt-1 leading-relaxed text-pretty text-ink-muted">{step.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
