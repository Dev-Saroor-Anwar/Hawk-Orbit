// Stands in for real photographs until they are uploaded through the admin panel.
export function PhotoPlaceholder({
  label,
  className = "",
  tone = "sky",
}: {
  label: string;
  className?: string;
  tone?: "sky" | "navy" | "sand";
}) {
  const tones = {
    sky: "bg-sky-100 text-navy-900/70",
    navy: "bg-navy-800 text-white/70",
    sand: "bg-sand text-ink-muted",
  };
  return (
    <div
      role="img"
      aria-label={`Photo placeholder: ${label}`}
      className={`relative flex items-end overflow-hidden rounded-2xl shadow-card ${tones[tone]} ${className}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="absolute top-1/2 left-1/2 size-10 -translate-x-1/2 -translate-y-1/2 opacity-40"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <circle cx="9" cy="10" r="1.6" />
        <path d="m21 16-5-5-8 8" />
      </svg>
      <span className="relative m-4 rounded-full bg-white/80 px-3 py-1 text-xs font-medium text-navy-900">
        {label}
      </span>
    </div>
  );
}
