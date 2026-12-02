import config from "@payload-config";
import { getPayload, type Payload } from "payload";
import { convertLexicalToHTML } from "@payloadcms/richtext-lexical/html";

import type { Event, News, SiteSetting, Team } from "../../payload-types";
import { archiveDocToEntry, newsDocToEntry, type ArchiveEntry } from "./archive";
import { isUpcoming } from "./format";

/*
 * The only module public pages use to read Payload. Every call runs with
 * `overrideAccess: false` and no `user`, so the collections' access rules apply
 * as for an anonymous visitor: published documents only, and the published
 * version (never a newer draft) of anything that has one.
 */

let cached: Promise<Payload> | undefined;
const payload = () => (cached ??= getPayload({ config }));

const PUBLIC = { overrideAccess: false, depth: 1 } as const;

/** On a never-saved global Payload returns its defaults, other fields `null`. */
export async function getSettings(): Promise<Partial<SiteSetting>> {
  const p = await payload();
  return p.findGlobal({ slug: "site-settings", ...PUBLIC });
}

export async function getHomeNews(): Promise<News[]> {
  const p = await payload();
  const res = await p.find({ collection: "news", sort: "-date", limit: 3, pagination: false, ...PUBLIC });
  return res.docs;
}

export async function getNewsList(): Promise<News[]> {
  const p = await payload();
  const res = await p.find({ collection: "news", sort: "-date", limit: 100, pagination: false, ...PUBLIC });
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

export async function getArticle(slug: string): Promise<News | null> {
  const p = await payload();
  const res = await p.find({
    collection: "news",
    where: { and: [{ slug: { equals: slug } }, { storyType: { equals: "article" } }] },
    limit: 1,
    pagination: false,
    ...PUBLIC,
  });
  return res.docs[0] ?? null;
}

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

type LexicalData = Parameters<typeof convertLexicalToHTML>[0]["data"];

/** Payload's converter escapes text; empty or missing content gives null. */
function richTextToHtml(data: unknown): string | null {
  if (!data) return null;
  const html = convertLexicalToHTML({ data: data as LexicalData });
  return html.trim() === "" ? null : html;
}

/** News flagged for the Archive (newest first), then Archive entries in editor order. */
export async function getArchiveEntries(): Promise<ArchiveEntry[]> {
  const p = await payload();
  const [news, archive] = await Promise.all([
    p.find({
      collection: "news",
      where: { alsoInArchive: { equals: true } },
      sort: "-date",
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
