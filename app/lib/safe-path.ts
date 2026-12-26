/**
 * Keeps a redirect target on this site. Anything that points elsewhere, such
 * as "https://…", "//…" or "javascript:…", becomes the fallback.
 */
export function safePath(target: string | null, fallback: string): string {
  if (!target) return fallback;
  try {
    const base = "http://same-site.invalid";
    const url = new URL(target, base);
    if (url.origin !== base || url.pathname.startsWith("//")) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
