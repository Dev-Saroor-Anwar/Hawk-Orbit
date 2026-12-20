// One period of a smooth wave, 1440 wide, that joins up with itself. Two periods side by
// side are slid left by one period on a loop, so the wave appears to flow without a seam.
function wavePath(top: number, bottom: number, base = 80) {
  const mid = (top + bottom) / 2;
  const period = (x: number) =>
    `C ${x + 240} ${bottom} ${x + 480} ${bottom} ${x + 720} ${mid} C ${x + 960} ${top} ${x + 1200} ${top} ${x + 1440} ${mid}`;
  return `M0 ${mid} ${period(0)} ${period(1440)} L2880 ${base} L0 ${base} Z`;
}

const flowingWave = {
  front: wavePath(26, 76),
  // The blue layers stop just short of the bottom edge, hidden under the front wave,
  // so none of their colour bleeds into the edge where the next section starts.
  middle: wavePath(12, 66, 78),
  back: wavePath(2, 56, 78),
};

const shapes = {
  // A soft wave that flows sideways (drawn by the flowing layers above).
  wave: flowingWave.front,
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
  if (shape === "wave") {
    return (
      // Overlaps the next section by a pixel so no hairline shows between them.
      <div aria-hidden="true" className={`${from} relative z-[1] -mb-px leading-[0]`}>
        <svg
          viewBox="0 0 1440 80"
          preserveAspectRatio="none"
          className={`block h-14 w-full overflow-hidden sm:h-20 lg:h-28 ${to} ${flip ? "-scale-x-100" : ""}`}
        >
          {/* Brand-blue waves behind the section's own colour, each moving at its own pace. */}
          <path d={flowingWave.back} className="wave-layer fill-sky-300/60 motion-safe:animate-wave-slow" />
          <path d={flowingWave.middle} className="wave-layer fill-sky-500/45 motion-safe:animate-wave-mid" />
          <path d={flowingWave.front} fill="currentColor" className="wave-layer motion-safe:animate-wave" />
        </svg>
      </div>
    );
  }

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
