// Serves files from private S3-compatible buckets (such as Backblaze B2) through the
// website's Cloudflare Worker. Downloads from B2 to Cloudflare are free, while B2 charges
// for downloads past three times what's stored, so photos and lecture videos come
// through here instead of straight from the bucket. See README > Deploying.
//
//   /storage/media/<key>              A public photo. The Worker signs the request with
//                                     a read-only key for the media bucket.
//   /storage/lectures/<bucket>/<key>  A lecture video. The API already signed the request
//                                     for a student whose access is current, and the
//                                     Worker passes it on unchanged, so the signature
//                                     still holds and nobody else can play it.
import { AwsClient } from "aws4fetch";

export type StorageEnv = {
  STORAGE_ENDPOINT?: string; // such as https://s3.us-west-004.backblazeb2.com
  STORAGE_REGION?: string; // read from a Backblaze endpoint when not set
  MEDIA_BUCKET?: string; // hawk-orbit-media when not set
  MEDIA_READ_KEY_ID?: string;
  MEDIA_READ_KEY_SECRET?: string;
  LECTURE_BUCKET?: string; // hawk-orbit-videos when not set
};

/** The bucket names in render.yaml, so only the endpoint and the key need setting. */
const DEFAULT_MEDIA_BUCKET = "hawk-orbit-media";
const DEFAULT_LECTURE_BUCKET = "hawk-orbit-videos";

/** us-west-004 from https://s3.us-west-004.backblazeb2.com, "auto" for anything else. */
function regionOf(env: StorageEnv): string {
  if (env.STORAGE_REGION) return env.STORAGE_REGION;
  const match = /^https:\/\/s3\.([a-z0-9-]+)\.backblazeb2\.com/.exec(env.STORAGE_ENDPOINT ?? "");
  return match ? match[1] : "auto";
}

const MEDIA_PREFIX = "/storage/media/";
const LECTURE_PREFIX = "/storage/lectures/";

// Request headers worth passing to the bucket: seeking in a video and cache checks.
const FORWARD_REQUEST = ["range", "if-range", "if-none-match", "if-modified-since"];
// Response headers worth passing back. Everything else (the host's own x-amz-* and
// x-bz-* headers, cookies) stays behind.
const FORWARD_RESPONSE = [
  "content-type",
  "content-length",
  "content-range",
  "accept-ranges",
  "etag",
  "last-modified",
  "cache-control",
  "content-disposition",
];

let client: AwsClient | undefined;

function mediaClient(env: StorageEnv): AwsClient {
  client ??= new AwsClient({
    accessKeyId: env.MEDIA_READ_KEY_ID ?? "",
    secretAccessKey: env.MEDIA_READ_KEY_SECRET ?? "",
    service: "s3",
    region: regionOf(env),
  });
  return client;
}

function notFound(): Response {
  return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
}

/** A key from the path: no empty, "." or ".." segments, so it can't reach another bucket. */
function cleanKey(raw: string): string | null {
  let rest: string;
  try {
    rest = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const segments = rest.split("/");
  if (!rest || segments.some((s) => s === "" || s === "." || s === ".." || s.includes("\\"))) {
    return null;
  }
  return rest;
}

function passOn(request: Request): Headers {
  const headers = new Headers();
  for (const name of FORWARD_REQUEST) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  return headers;
}

function answer(upstream: Response, cacheControl?: string): Response {
  if (upstream.status === 403 || upstream.status === 404) {
    // A wrong or expired signature, or a missing file: say no more than that.
    const expired = upstream.status === 403;
    return new Response(expired ? "This link has expired. Reload the page." : "Not found", {
      status: upstream.status,
      headers: { "cache-control": "no-store" },
    });
  }
  const headers = new Headers();
  for (const name of FORWARD_RESPONSE) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (cacheControl) headers.set("cache-control", cacheControl);
  headers.set("x-content-type-options", "nosniff");
  return new Response(upstream.body, { status: upstream.status, headers });
}

/** The answer for a /storage/ address, or null for any other address. */
export async function serveStorage(request: Request, env: StorageEnv): Promise<Response | null> {
  const url = new URL(request.url);
  const isMedia = url.pathname.startsWith(MEDIA_PREFIX);
  const isLecture = url.pathname.startsWith(LECTURE_PREFIX);
  if (!isMedia && !isLecture) return null;

  const endpoint = env.STORAGE_ENDPOINT?.replace(/\/$/, "");
  if (!endpoint || (request.method !== "GET" && request.method !== "HEAD")) return notFound();

  if (isMedia) {
    const key = cleanKey(url.pathname.slice(MEDIA_PREFIX.length));
    if (!key || !env.MEDIA_READ_KEY_ID || !env.MEDIA_READ_KEY_SECRET) return notFound();
    const mediaBucket = env.MEDIA_BUCKET || DEFAULT_MEDIA_BUCKET;
    const target = `${endpoint}/${mediaBucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
    const upstream = await mediaClient(env).fetch(target, {
      method: request.method,
      headers: passOn(request),
    });
    return answer(upstream);
  }

  // Lectures: only the lecture bucket, and only requests that carry a signature.
  const rest = url.pathname.slice(LECTURE_PREFIX.length);
  const bucket = rest.split("/", 1)[0];
  const key = cleanKey(rest.slice(bucket.length + 1));
  if (bucket !== (env.LECTURE_BUCKET || DEFAULT_LECTURE_BUCKET) || !key) return notFound();
  if (!url.searchParams.get("X-Amz-Signature")) return notFound();
  const upstream = await fetch(`${endpoint}${url.pathname.slice(LECTURE_PREFIX.length - 1)}${url.search}`, {
    method: request.method,
    headers: passOn(request),
  });
  return answer(upstream, "private, max-age=3600");
}
