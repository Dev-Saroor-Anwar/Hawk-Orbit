/** Decorative orbit rings, a nod to the Hawk Orbit name. Sits behind section content. */
export function OrbitRings({ className = "", tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  const stroke = tone === "dark" ? "text-navy-900/20" : "text-white/20";
  const dot = tone === "dark" ? "text-sky-500" : "text-sky-100";
  return (
    <svg aria-hidden="true" viewBox="0 0 600 600" className={`pointer-events-none absolute ${className}`} fill="none">
      <g className={stroke} stroke="currentColor" strokeWidth="1.5">
        <ellipse cx="300" cy="300" rx="290" ry="290" />
        <ellipse cx="300" cy="300" rx="215" ry="215" strokeDasharray="4 10" />
        <ellipse cx="300" cy="300" rx="140" ry="140" />
      </g>
      <g className={`${dot} motion-safe:animate-[spin_60s_linear_infinite]`} style={{ transformOrigin: "300px 300px" }}>
        <circle cx="300" cy="10" r="9" fill="currentColor" />
        <circle cx="515" cy="300" r="7" fill="currentColor" opacity="0.8" />
        <circle cx="160" cy="440" r="6" fill="currentColor" opacity="0.7" />
      </g>
    </svg>
  );
}
