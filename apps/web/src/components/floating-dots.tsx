// Fixed positions so the server and browser draw the same dots.
// [left %, top %, size px, colour, animation delay s]
const DOTS: [number, number, number, "blue" | "white" | "navy", number][] = [
  [6, 18, 10, "blue", 0],
  [14, 72, 6, "white", 1.2],
  [22, 38, 8, "navy", 2.4],
  [31, 84, 12, "blue", 0.6],
  [38, 12, 6, "white", 3.1],
  [47, 56, 9, "blue", 1.8],
  [55, 26, 7, "white", 0.3],
  [61, 78, 6, "navy", 2.7],
  [69, 44, 11, "white", 1.5],
  [76, 14, 8, "blue", 3.6],
  [83, 66, 6, "white", 0.9],
  [90, 34, 10, "blue", 2.1],
  [95, 86, 7, "navy", 1.1],
];

/**
 * Softly floating and twinkling dots in the brand's blue and white. ``on`` is the
 * background they sit on: white dots get a blue glow on light backgrounds so they show.
 */
export function FloatingDots({ on = "light", className = "" }: { on?: "light" | "dark"; className?: string }) {
  const colour = {
    light: {
      blue: "bg-sky-500",
      navy: "bg-navy-900",
      white: "bg-white shadow-[0_0_0_2px_rgba(75,129,201,0.55),0_0_12px_rgba(75,129,201,0.6)]",
    },
    dark: {
      blue: "bg-sky-500 shadow-[0_0_12px_rgba(75,129,201,0.9)]",
      navy: "bg-sky-100",
      white: "bg-white shadow-[0_0_14px_rgba(255,255,255,0.8)]",
    },
  }[on];

  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {DOTS.map(([left, top, size, tone, delay], index) => (
        <span
          key={index}
          className="absolute motion-safe:animate-float"
          style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${delay}s`, animationDuration: `${6 + (index % 4)}s` }}
        >
          <span
            className={`block rounded-full motion-safe:animate-twinkle ${colour[tone]}`}
            style={{ width: size, height: size, animationDelay: `${delay / 2}s` }}
          />
        </span>
      ))}
    </div>
  );
}
