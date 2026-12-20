// One period of a smooth wave, 1440 wide, that joins up with itself. Two periods side by
// side are slid left by one period on a loop, so the wave appears to flow without a seam.
function wavePath(top: number, bottom: number) {
  const mid = (top + bottom) / 2;
  const period = (x: number) =>
    `C ${x + 240} ${bottom} ${x + 480} ${bottom} ${x + 720} ${mid} C ${x + 960} ${top} ${x + 1200} ${top} ${x + 1440} ${mid}`;
  return `M0 ${mid} ${period(0)} ${period(1440)} L2880 80 L0 80 Z`;
}

const flowingWave = {
  front: wavePath(20, 76),
  back: wavePath(6, 64),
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
      <div aria-hidden="true" className={`${from} leading-[0]`}>
        <svg
          viewBox="0 0 1440 80"
          preserveAspectRatio="none"
          className={`block h-10 w-full overflow-hidden sm:h-14 lg:h-20 ${to} ${flip ? "-scale-x-100" : ""}`}
        >
          <path d={flowingWave.back} fill="currentColor" opacity="0.35" className="wave-layer motion-safe:animate-wave-slow" />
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
