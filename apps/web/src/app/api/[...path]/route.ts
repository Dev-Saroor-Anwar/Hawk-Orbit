import type { NextRequest } from "next/server";

/**
 * Forwards /api/... to the API at API_ORIGIN, so the browser only ever talks to the
 * website's own address. The API's sign-in cookies then belong to the website, which
 * keeps admins and students signed in even when the website and the API live on
 * unrelated addresses (for example *.workers.dev and *.up.railway.app), where Safari
 * would block them as third-party cookies.
 *
 * Used when NEXT_PUBLIC_API_URL is "/api". With NEXT_PUBLIC_API_URL set to the API's own
 * address (as in local development), nothing calls this route.
 */

// Headers that describe one connection, or that fetch sets itself.
const REQUEST_HEADERS_TO_DROP = [
  "connection",
  "keep-alive",
  "proxy-connection",
  "transfer-encoding",
  "upgrade",
  "te",
  "trailer",
  "host",
  "content-length",
  "x-forwarded-for",
  "x-forwarded-host",
  "x-forwarded-proto",
  "x-real-ip",
  // Only this route may say who the visitor is.
  "x-visitor-address",
  "x-proxy-secret",
];

// The body is passed on already decoded, so its original encoding and length no longer apply.
const RESPONSE_HEADERS_TO_DROP = ["connection", "keep-alive", "transfer-encoding", "content-encoding", "content-length"];

function clientIp(request: NextRequest): string | null {
  return (
    request.headers.get("cf-connecting-ip") ??
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    null
  );
}

async function forward(request: NextRequest): Promise<Response> {
  const origin = process.env.API_ORIGIN?.replace(/\/$/, "");
  if (!origin) {
    return Response.json({ detail: "The website is not connected to the API (API_ORIGIN is not set)." }, { status: 503 });
  }

  // Keep the path exactly as sent, minus the /api prefix.
  const path = request.nextUrl.pathname.replace(/^\/api(?=\/|$)/, "") || "/";
  const target = `${origin}${path}${request.nextUrl.search}`;

  const headers = new Headers(request.headers);
  for (const name of REQUEST_HEADERS_TO_DROP) headers.delete(name);
  for (const name of [...headers.keys()]) if (name.startsWith("cf-")) headers.delete(name);
  // The API limits traffic and counts visits per visitor, so pass on who the visitor is.
  const ip = clientIp(request);
  if (ip) {
    headers.set("x-forwarded-for", ip);
    // The API only believes the address when it comes with the secret they share.
    const secret = process.env.API_PROXY_SECRET;
    if (secret) {
      headers.set("x-visitor-address", ip);
      headers.set("x-proxy-secret", secret);
    }
  }

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      // Redirects (Razorpay's return, signed video links) go back to the browser as they are.
      redirect: "manual",
      ...(hasBody ? { duplex: "half" } : {}),
    } as RequestInit);
  } catch {
    return Response.json({ detail: "The API could not be reached. Please try again." }, { status: 502 });
  }

  const responseHeaders = new Headers(upstream.headers);
  for (const name of RESPONSE_HEADERS_TO_DROP) responseHeaders.delete(name);
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export const GET = forward;
export const HEAD = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
export const OPTIONS = forward;
