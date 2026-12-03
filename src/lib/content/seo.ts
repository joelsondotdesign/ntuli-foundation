import type { Media, News } from "../../payload-types";

const SUFFIX = " | Ntuli Foundation";

const clean = (value: string | null | undefined): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

const asMedia = (value: number | Media | null | undefined): Media | null =>
  typeof value === "object" && value ? value : null;

/**
 * What search results and social shares show for an article: the editor's
 * "Search and sharing" overrides where they are filled in, otherwise the
 * headline, summary and story image.
 *
 * The title always ends " | Ntuli Foundation" (once). `image` is the resolved
 * media document, or null when none is populated (an id alone is not enough).
 */
export function articleMeta(
  doc: Pick<News, "title" | "summary" | "image"> & { seo?: Partial<NonNullable<News["seo"]>> | null },
): { title: string; description: string; image: Media | null } {
  const title = clean(doc.seo?.title) ?? doc.title;
  return {
    title: title.endsWith(SUFFIX.trim()) ? title : `${title}${SUFFIX}`,
    description: clean(doc.seo?.description) ?? doc.summary,
    image: asMedia(doc.seo?.image) ?? asMedia(doc.image),
  };
}
