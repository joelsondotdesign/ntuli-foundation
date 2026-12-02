import { sanitizeUrl } from "payload/shared";

/*
 * Where a link in an article body (or an Archive description) points. Shared
 * by the article page's JSX converters and the Archive overlay's HTML
 * converters, so the two render the same link the same way.
 *
 * Every href passes through Payload's sanitizeUrl, which turns anything but
 * http(s), mailto, tel, relative paths and #fragments into "#". That and
 * anything we cannot resolve come back as null: the caller then renders the
 * link's words without a link, rather than a dead or dangerous one.
 */

/** The `fields` of a Lexical link node, as far as this module reads them. */
export type LinkFields = {
  linkType?: "custom" | "internal" | null;
  url?: string | null;
  doc?: { relationTo?: string; value?: unknown } | null;
};

type StoryRef = { storyType?: string | null; slug?: string | null; linkUrl?: string | null };

function safe(href: string | null | undefined): string | null {
  if (!href) return null;
  const clean = sanitizeUrl(href);
  return clean === "" || clean === "#" ? null : clean;
}

/**
 * An internal link to a News story: the article's own page, or for a
 * link-out story the address it links to. The editor only offers News
 * (LinkFeature enabledCollections), but older content or an unpopulated
 * reference (an id, e.g. a story that is not published) resolves to null.
 */
export function internalDocToHref(doc: LinkFields["doc"]): string | null {
  if (doc?.relationTo !== "news" || !doc.value || typeof doc.value !== "object") return null;
  const story = doc.value as StoryRef;
  if (story.storyType === "article" && story.slug) return `/news/${encodeURIComponent(story.slug)}`;
  if (story.storyType === "link") return safe(story.linkUrl);
  return null;
}

/** The safe href for a link node, or null to render its text unlinked. */
export function linkHref(fields: LinkFields | null | undefined): string | null {
  if (!fields) return null;
  if (fields.linkType === "internal") return internalDocToHref(fields.doc);
  return safe(fields.url);
}
