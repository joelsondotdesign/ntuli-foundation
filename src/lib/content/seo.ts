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

const PAGES = ["/", "/what-we-do", "/our-team", "/studio", "/news", "/archive"];

/** The six pages, then one entry per published article. Pure. */
export function sitemapEntries(
  origin: string,
  articles: Array<{ slug: string; updatedAt: string }>,
): Array<{ url: string; lastModified?: string }> {
  return [
    ...PAGES.map((path) => ({ url: `${origin}${path}` })),
    ...articles.map((a) => ({ url: `${origin}/news/${a.slug}`, lastModified: a.updatedAt })),
  ];
}

/**
 * Only the live production site (or a local run, where VERCEL_ENV is unset)
 * may be crawled; previews and other deployments are closed to everyone.
 */
export function robotsRules(
  vercelEnv: string | undefined,
  origin: string,
): { rules: { userAgent: string; allow?: string; disallow?: string | string[] }; sitemap?: string } {
  if (vercelEnv && vercelEnv !== "production") return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/preview"] },
    sitemap: `${origin}/sitemap.xml`,
  };
}
