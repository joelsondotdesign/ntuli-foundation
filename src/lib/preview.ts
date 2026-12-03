/*
 * Pure helpers for draft preview: the links the admin's Preview button opens,
 * and the check that keeps /preview and /preview/exit from redirecting anywhere
 * but a page on this site. No Next or Payload imports, so node:test can load it.
 */

const SAME_SITE = "http://same-site.invalid";

/**
 * The path to send an editor to after /preview or /preview/exit, or "/" when
 * the input is not plainly a path on this site.
 *
 * Accepts only a single leading "/" followed by a path (query and fragment
 * kept). Refuses "//host" and "/\host" (browsers read both as another site),
 * backslashes anywhere, schemes ("https:", "javascript:"), anything not
 * starting with "/", whitespace and control characters (the URL parser strips
 * a tab or newline, so "/\t/host" would become "//host"), and an encoded "/"
 * or "\" straight after the first slash.
 */
export function safePreviewPath(input: string | null): string {
  if (!input || input[0] !== "/") return "/";
  if (input[1] === "/" || input.includes("\\")) return "/";
  if (/[\s\u0000-\u001f\u007f]/.test(input)) return "/";
  if (/^\/%(?:25)*(?:2f|5c)/i.test(input)) return "/";
  let parsed: URL;
  try {
    parsed = new URL(input, SAME_SITE);
  } catch {
    return "/";
  }
  return parsed.origin === SAME_SITE ? input : "/";
}

/** The link that turns preview on and opens `path`. */
export function previewHref(path: string): string {
  return `/preview?path=${encodeURIComponent(path)}`;
}

/** The link that turns preview off and returns to `path`. */
export function exitPreviewHref(path: string): string {
  return `/preview/exit?path=${encodeURIComponent(path)}`;
}

/**
 * The admin sign-in page, set to come back to the same preview afterwards
 * (Payload's login reads `?redirect=` and accepts only same-site paths).
 */
export function loginForPreviewHref(path: string): string {
  return `/admin/login?redirect=${encodeURIComponent(previewHref(path))}`;
}

/** Where a News item appears: an article on its own page, a link-out story on /news. */
export function newsPreviewPath(doc: { storyType?: unknown; slug?: unknown }): string {
  if (doc.storyType === "article" && typeof doc.slug === "string" && doc.slug !== "") {
    return `/news/${doc.slug}`;
  }
  return "/news";
}
