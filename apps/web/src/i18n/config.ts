/**
 * The languages the public website is available in. English lives at the plain
 * addresses (/about); Hindi lives under /hi (/hi/about). The proxy maps the plain
 * addresses onto the [lang] route internally, so visitors never see /en.
 */
export const locales = ["en", "hi"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

export const hasLocale = (value: string | undefined): value is Locale =>
  locales.includes(value as Locale);

/** Details used by the language switch and in page metadata. */
export const localeInfo: Record<Locale, { label: string; short: string; htmlLang: string; ogLocale: string }> = {
  en: { label: "English", short: "EN", htmlLang: "en-IN", ogLocale: "en_IN" },
  hi: { label: "हिन्दी", short: "हिं", htmlLang: "hi-IN", ogLocale: "hi_IN" },
};

/** A site path in the given language: "/about" stays "/about" in English and becomes "/hi/about" in Hindi. */
export function localizePath(locale: Locale, path: string): string {
  if (!path.startsWith("/") || locale === defaultLocale) return path;
  if (path === "/") return `/${locale}`;
  if (path.startsWith("/#")) return `/${locale}${path.slice(1)}`;
  return `/${locale}${path}`;
}

/**
 * The language of a path, and the same path without its language prefix. English pages
 * can report their internal /en address on the client, so /en is understood too.
 */
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  for (const locale of locales) {
    if (pathname === `/${locale}`) return { locale, path: "/" };
    if (pathname.startsWith(`/${locale}/`)) return { locale, path: pathname.slice(locale.length + 1) };
  }
  return { locale: defaultLocale, path: pathname };
}

/** The address visitors see for a path: /en/about becomes /about, /hi/about stays as it is. */
export function publicPath(pathname: string): string {
  const { locale, path } = splitLocale(pathname);
  return localizePath(locale, path);
}
