const shapes = {
  // A soft double wave.
  wave: "M0 48 C 180 88 360 88 540 56 C 720 24 900 8 1080 32 C 1260 56 1350 72 1440 60 L1440 80 L0 80 Z",
  // One wide arc, like the edge of an orbit.
  arc: "M0 80 C 360 0 1080 0 1440 80 Z",
  // A gentle slope.
  tilt: "M0 80 L1440 16 L1440 80 Z",
} as const;

/**
 * A shaped edge between two sections. ``from`` is the colour of the section above
 * (a background class) and ``to`` the colour of the section below (a text class, used as
 * the shape's fill).
 */
export function SectionDivider({
  shape = "wave",
  from,
  to,
  flip = false,
}: {
  shape?: keyof typeof shapes;
  from: string;
  to: string;
  flip?: boolean;
}) {
  return (
    <div aria-hidden="true" className={`${from} leading-[0]`}>
      <svg
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        className={`block h-10 w-full sm:h-14 lg:h-20 ${to} ${flip ? "-scale-x-100" : ""}`}
      >
        <path d={shapes[shape]} fill="currentColor" />
      </svg>
    </div>
  );
}
