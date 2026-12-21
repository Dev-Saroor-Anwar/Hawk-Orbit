import { contentFor, fill } from "@/content";
import { getLocale } from "@/i18n/server";

const icons: Record<string, React.ReactNode> = {
  Facebook: <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />,
  LinkedIn: (
    <>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect x="2" y="9" width="4" height="12" />
      <circle cx="4" cy="4" r="2" />
    </>
  ),
  Instagram: (
    <>
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </>
  ),
};

/**
 * Social icons from `site.socials`. An entry without a link still shows its
 * icon, but it is not clickable until the link is added in `content/en/site.ts`.
 */
export async function SocialLinks({ tone = "dark", className = "" }: { tone?: "dark" | "light"; className?: string }) {
  const ring =
    tone === "light"
      ? "border-white/30 text-white hover:border-white hover:bg-white/10"
      : "border-navy-900/20 text-navy-900 hover:border-navy-900 hover:bg-navy-900/5";
  const { site, ui } = contentFor(await getLocale());
  const pending = tone === "light" ? "border-white/15 text-white/45" : "border-navy-900/10 text-navy-900/40";

  return (
    <ul className={`flex flex-wrap gap-3 ${className}`}>
      {site.socials.map((social) => {
        const icon = (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            {icons[social.label]}
          </svg>
        );
        return (
          <li key={social.label}>
            {social.href ? (
              <a
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={fill(ui.social.on, { name: social.label })}
                className={`inline-flex size-11 items-center justify-center rounded-full border transition-colors ${ring}`}
              >
                {icon}
              </a>
            ) : (
              <span
                title={fill(ui.social.comingSoon, { name: social.label })}
                className={`inline-flex size-11 items-center justify-center rounded-full border ${pending}`}
              >
                {icon}
                <span className="sr-only">{social.label} ({ui.social.comingSoonShort})</span>
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
