/**
 * Where to go after signing in, from the `next` part of the address. Only a page of this
 * site: the browser itself works out where the address leads, because it reads some, such
 * as `/\evil.example`, as another site.
 */
export function safeNext(value: string | null, origin: string): string | null {
  if (!value?.startsWith("/")) return null;
  try {
    const url = new URL(value, origin);
    // A path such as /.//evil.example only becomes another site's address once it is tidied up.
    if (url.origin !== origin || url.pathname.startsWith("//")) return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}
