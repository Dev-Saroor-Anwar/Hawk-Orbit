import { NextResponse, type NextRequest } from "next/server";

import { defaultLocale, hasLocale, languageCookie, locales, localizePath } from "@/i18n/config";

const prefixed = locales.filter((locale) => locale !== defaultLocale);

/**
 * English pages keep their plain addresses (/about) and are served from the /en route
 * internally. Other languages live under their code (/hi, /ta, /ml). Anyone who types
 * /en/... is sent to the plain address so each page has only one English URL.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (prefixed.some((locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`))) return;

  if (pathname === "/en" || pathname.startsWith("/en/")) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.redirect(url, 308);
  }

  // Someone who comes back to the site gets the home page in the language they chose. Only
  // the home page, so a shared link always opens as it is, and only on arrival, so links
  // inside the site do what they say.
  const chosen = request.cookies.get(languageCookie)?.value;
  if (pathname === "/" && hasLocale(chosen) && chosen !== defaultLocale && request.headers.get("sec-fetch-site") !== "same-origin") {
    const url = request.nextUrl.clone();
    url.pathname = localizePath(chosen, "/");
    return NextResponse.redirect(url, 307);
  }

  const url = request.nextUrl.clone();
  url.pathname = `/en${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: [
    // Everything except the admin panel, Next.js internals, metadata files and files with an extension.
    "/((?!admin|_next|api|opengraph-image|icon|apple-icon|sitemap.xml|robots.txt|favicon.ico|.*\\..*).*)",
  ],
};
