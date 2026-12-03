import config from "@payload-config";
import { cache } from "react";
import { getPayload } from "payload";
import type { SerializedAutoLinkNode, SerializedLinkNode } from "@payloadcms/richtext-lexical";
import { convertLexicalToHTML, type HTMLConverter, type HTMLConvertersFunction } from "@payloadcms/richtext-lexical/html";

import type { Event, News, SiteSetting, Team } from "../../payload-types";
import { archiveDocToEntry, newsDocToEntry, type ArchiveEntry } from "./archive";
import { isUpcoming } from "./format";
import { linkHref } from "./richtext";

/*
 * The only module public pages use to read Payload. Every call runs with
 * `overrideAccess: false` and no `user`, so the collections' access rules apply
 * as for an anonymous visitor: published documents only, and the published
 * version (never a newer draft) of anything that has one.
 */

// Not memoised here: getPayload already caches the instance, and clears its
// cache when connecting fails. Holding the promise ourselves would keep a
// rejected one forever, and every page would fail until a restart.
const payload = () => getPayload({ config });

// Day-only dates are all stored at 12:00 UTC, so stories on the same day
// tie on `date`; the one created later comes first.
const NEWEST_FIRST = ["-date", "-createdAt"];

const PUBLIC = { overrideAccess: false, depth: 1 } as const;

/**
 * On a never-saved global Payload returns its defaults, other fields `null`.
 * Wrapped in React's cache(): a page and its SiteChrome both ask for it
 * during one render, and should share one query.
 */
export const getSettings = cache(async (): Promise<Partial<SiteSetting>> => {
  const p = await payload();
  return p.findGlobal({ slug: "site-settings", ...PUBLIC });
});

export async function getHomeNews(): Promise<News[]> {
  const p = await payload();
  const res = await p.find({ collection: "news", sort: NEWEST_FIRST, limit: 3, pagination: false, ...PUBLIC });
  return res.docs;
}

export async function getNewsList(): Promise<News[]> {
  const p = await payload();
  const res = await p.find({ collection: "news", sort: NEWEST_FIRST, limit: 100, pagination: false, ...PUBLIC });
  return res.docs;
}

/** 00:00 today in Africa/Johannesburg (UTC+2, no daylight saving), as a UTC instant. */
function startOfSouthAfricanDay(now: Date): Date {
  const shifted = new Date(now.getTime() + 2 * 3600_000);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()) - 2 * 3600_000);
}

export async function getUpcomingEvents(now: Date = new Date()): Promise<Event[]> {
  const p = await payload();
  /*
   * Not `startDate >= now`: a date-only event is stored at 00:00 SAST and must
   * stay upcoming for that whole day (see isUpcoming). Fetch from the start of
   * today in South Africa, then let isUpcoming drop the timed events already over.
   */
  const res = await p.find({
    collection: "events",
    where: { startDate: { greater_than_equal: startOfSouthAfricanDay(now).toISOString() } },
    sort: "startDate",
    limit: 100,
    pagination: false,
    ...PUBLIC,
  });
  return res.docs.filter((e) => isUpcoming(e.startDate, now));
}

export async function getTeam(): Promise<{ founders: Team[]; team: Team[] }> {
  const p = await payload();
  const res = await p.find({ collection: "team", sort: "_order", limit: 200, pagination: false, ...PUBLIC });
  return {
    founders: res.docs.filter((m) => m.group === "founders"),
    team: res.docs.filter((m) => m.group === "team"),
  };
}

/** Cached per render: generateMetadata and the page both look the article up. */
export const getArticle = cache(async (slug: string): Promise<News | null> => {
  const p = await payload();
  const res = await p.find({
    collection: "news",
    where: { and: [{ slug: { equals: slug } }, { storyType: { equals: "article" } }] },
    limit: 1,
    pagination: false,
    ...PUBLIC,
  });
  return res.docs[0] ?? null;
});

export async function getArticleSlugs(): Promise<string[]> {
  const p = await payload();
  const res = await p.find({
    collection: "news",
    where: { storyType: { equals: "article" } },
    limit: 1000,
    pagination: false,
    depth: 0,
    overrideAccess: false,
    select: { slug: true },
  });
  return res.docs.flatMap((d) => (d.slug ? [d.slug] : []));
}

/**
 * Published articles only, for the sitemap. Always `overrideAccess: false`
 * and never affected by draft/preview mode: a sitemap must not list drafts.
 */
export async function getArticlesForSitemap(): Promise<Array<{ slug: string; updatedAt: string }>> {
  const p = await payload();
  const res = await p.find({
    collection: "news",
    where: { storyType: { equals: "article" } },
    limit: 1000,
    pagination: false,
    depth: 0,
    overrideAccess: false,
    select: { slug: true, updatedAt: true },
  });
  return res.docs.flatMap((d) => (d.slug ? [{ slug: d.slug, updatedAt: d.updatedAt }] : []));
}

type LexicalData = Parameters<typeof convertLexicalToHTML>[0]["data"];

const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Same links as the article page: sanitised, internal ones resolved, unresolvable ones as plain text. */
const link: HTMLConverter<SerializedLinkNode | SerializedAutoLinkNode> = ({ node, nodesToHTML, providedStyleTag }) => {
  const children = nodesToHTML({ nodes: node.children }).join("");
  const href = linkHref(node.fields);
  if (!href) return children;
  const newTab = node.fields.newTab ? ' rel="noopener noreferrer" target="_blank"' : "";
  return `<a${providedStyleTag} href="${escapeAttr(href)}"${newTab}>${children}</a>`;
};

const htmlConverters: HTMLConvertersFunction = ({ defaultConverters }) => ({
  ...defaultConverters,
  link,
  autolink: link,
  // Backstop for content the editor no longer offers (e.g. a Relationship
  // block): render nothing rather than the words "unknown node".
  unknown: () => "",
});

/** Payload's converter escapes text; empty or missing content gives null. */
function richTextToHtml(data: unknown): string | null {
  if (!data) return null;
  const html = convertLexicalToHTML({ data: data as LexicalData, converters: htmlConverters });
  return html.trim() === "" ? null : html;
}

/** News flagged for the Archive (newest first), then Archive entries in editor order. */
export async function getArchiveEntries(): Promise<ArchiveEntry[]> {
  const p = await payload();
  const [news, archive] = await Promise.all([
    p.find({
      collection: "news",
      where: { alsoInArchive: { equals: true } },
      sort: NEWEST_FIRST,
      limit: 1000,
      pagination: false,
      ...PUBLIC,
    }),
    p.find({ collection: "archive", sort: "_order", limit: 1000, pagination: false, ...PUBLIC }),
  ]);
  return [
    ...news.docs.map((d) => newsDocToEntry(d, richTextToHtml(d.body))),
    ...archive.docs.map((d) => archiveDocToEntry(d, richTextToHtml(d.description))),
  ];
}
