const colors = {
  paper: "var(--color-paper)",
  sand: "var(--color-sand)",
  "sky-50": "var(--color-sky-50)",
  "navy-900": "var(--color-navy-900)",
} as const;

type SectionColor = keyof typeof colors;

// Going straight from a light colour to navy passes through grey, so the blend goes
// through the brand blues instead.
const lightToNavy = ["var(--color-sky-100) 22%", "var(--color-sky-500) 62%", "var(--color-navy-800) 86%"];

/** A soft band between two sections, where the colour above blends into the colour below. */
export function SectionDivider({ from, to }: { from: SectionColor; to: SectionColor }) {
  const dark = from === "navy-900" || to === "navy-900";
  // Drawn from the light side to navy, whichever way round the sections are.
  const stops = dark
    ? [colors[from === "navy-900" ? to : from], ...lightToNavy, colors["navy-900"]]
    : [colors[from], colors[to]];
  return (
    <div
      aria-hidden="true"
      className={dark ? "h-32 sm:h-40 lg:h-52" : "h-16 sm:h-20 lg:h-28"}
      style={{ backgroundImage: `linear-gradient(${from === "navy-900" ? "to top" : "to bottom"}, ${stops.join(", ")})` }}
    />
  );
}
