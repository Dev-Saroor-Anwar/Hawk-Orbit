import { NextResponse, type NextRequest } from "next/server";

/**
 * English pages keep their plain addresses (/about) and are served from the /en route
 * internally. Hindi pages live under /hi. Anyone who types /en/... is sent to the plain
 * address so each page has only one English URL.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/hi" || pathname.startsWith("/hi/")) return;

  if (pathname === "/en" || pathname.startsWith("/en/")) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(3) || "/";
    return NextResponse.redirect(url, 308);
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
