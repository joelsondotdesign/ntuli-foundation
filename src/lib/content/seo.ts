import type { Event, Media, News, SiteSetting } from "../../payload-types";
import { visibleSocials } from "./format.ts";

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
 * Only the live site (or a local run, where VERCEL_ENV is unset) may be
 * crawled. On Vercel that means a production deployment whose SITE_URL is the
 * real origin; previews, and the pre-cutover *.vercel.app production deploy,
 * are closed to everyone.
 *
 * The open case blocks /admin, /api and /preview, but allows /api/media/file/
 * back in (the longer rule wins), because that is where share images and
 * JSON-LD images are served from when media is stored locally.
 */
export function robotsRules(
  vercelEnv: string | undefined,
  siteUrl: string | undefined,
  origin: string,
): { rules: { userAgent: string; allow?: string | string[]; disallow?: string | string[] }; sitemap?: string } {
  const closed = { rules: { userAgent: "*", disallow: "/" } };
  if (vercelEnv && (vercelEnv !== "production" || (siteUrl ?? "").replace(/\/+$/, "") !== origin)) return closed;
  return {
    rules: { userAgent: "*", allow: ["/", "/api/media/file/"], disallow: ["/admin", "/api", "/preview"] },
    sitemap: `${origin}/sitemap.xml`,
  };
}

/** Serialises structured data for a <script type="application/ld+json">; `<` is escaped so stored text cannot close the tag. */
export function jsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

const absolute = (url: string, origin: string): string => (/^https?:\/\//i.test(url) ? url : `${origin}${url}`);

/** The Foundation's filled-in social profiles, for the organisation's `sameAs`. */
export function sameAsUrls(s: Partial<SiteSetting>): string[] {
  return visibleSocials(s).map((x) => x.href);
}

const organisation = (origin: string) => ({
  "@type": "Organization",
  "@id": `${origin}/#organisation`,
  name: "Ntuli Foundation",
  url: `${origin}/`,
});

export function eventJsonLd(
  e: Pick<Event, "title" | "startDate" | "location" | "actionType" | "actionUrl">,
  origin: string,
): Record<string, unknown> {
  const url = e.actionType === "button" ? e.actionUrl?.trim() : undefined;
  return {
    "@type": "Event",
    name: e.title,
    startDate: e.startDate,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    location: {
      "@type": "Place",
      name: e.location,
      address: { "@type": "PostalAddress", addressCountry: "ZA" },
    },
    organizer: organisation(origin),
    ...(url && url.toLowerCase().startsWith("https:") ? { url } : {}),
  };
}

export function articleJsonLd(
  doc: Pick<News, "title" | "summary" | "image" | "slug" | "date" | "updatedAt"> & { seo?: Partial<NonNullable<News["seo"]>> | null },
  origin: string,
): Record<string, unknown> {
  const img = articleMeta(doc).image?.url;
  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: doc.title,
    datePublished: doc.date,
    dateModified: doc.updatedAt,
    ...(img ? { image: absolute(img, origin) } : {}),
    author: organisation(origin),
    publisher: {
      ...organisation(origin),
      logo: { "@type": "ImageObject", url: `${origin}/assets/img/logo.png` },
    },
    mainEntityOfPage: `${origin}/news/${doc.slug}`,
  };
}
