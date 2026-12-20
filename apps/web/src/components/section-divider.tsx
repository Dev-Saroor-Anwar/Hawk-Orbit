// One period of a smooth wave, 1440 wide, that joins up with itself. Two periods side by
// side are slid left by one period on a loop, so the wave appears to flow without a seam.
function wavePath(top: number, bottom: number, base = 80) {
  const mid = (top + bottom) / 2;
  const period = (x: number) =>
    `C ${x + 240} ${bottom} ${x + 480} ${bottom} ${x + 720} ${mid} C ${x + 960} ${top} ${x + 1200} ${top} ${x + 1440} ${mid}`;
  return `M0 ${mid} ${period(0)} ${period(1440)} L2880 ${base} L0 ${base} Z`;
}

const flowingWave = {
  front: wavePath(26, 76, 84),
  // The blue layers stop just short of the bottom edge, hidden under the front wave,
  // so none of their colour bleeds into the edge where the next section starts.
  middle: wavePath(12, 66, 78),
  back: wavePath(2, 56, 78),
};

// Arcs and slopes can't slide sideways like the wave, so their layers sway instead: each
// one leans left and right and swells a little, anchored on the bottom edge. The blue
// layers sit higher than the front one so they show as bands of colour above it, and
// stop just short of the bottom edge so no blue bleeds into the next section. Front
// layers run a little past the bottom edge so the edge row is always solid.
const swayingShapes = {
  // One wide arc, like the edge of an orbit.
  arc: {
    front: "M0 84 L0 80 C 360 0 1080 0 1440 80 L1440 84 Z",
    middle: "M0 78 C 360 -10 1080 -10 1440 78 Z",
    back: "M0 78 C 360 -22 1080 -22 1440 78 Z",
  },
  // A gentle slope. Drawn past both sides so leaning never opens a gap at the edges.
  tilt: {
    front: "M-40 84 L-40 80 L1480 13 L1480 84 Z",
    middle: "M-40 78 L1480 5 L1480 78 Z",
    back: "M-40 78 L-40 72 L1480 4 L1480 78 Z",
  },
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
  shape?: "wave" | keyof typeof swayingShapes;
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

  const layers = swayingShapes[shape];
  return (
    <div aria-hidden="true" className={`${from} relative z-[1] -mb-px leading-[0]`}>
      <svg
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        className={`block h-12 w-full overflow-hidden sm:h-16 lg:h-24 ${to} ${flip ? "-scale-x-100" : ""}`}
      >
        <path d={layers.back} className="sway-layer fill-sky-300/60 motion-safe:animate-sway-slow" />
        <path d={layers.middle} className="sway-layer fill-sky-500/45 motion-safe:animate-sway-mid" />
        <path d={layers.front} fill="currentColor" className="sway-layer motion-safe:animate-sway" />
      </svg>
    </div>
  );
}
