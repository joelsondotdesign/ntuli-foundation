import type { Archive, News } from "../../payload-types";
import { categoryLabel, isBlank, mediaSrc, sastYear } from "./format.ts";

export type ArchiveEntry = {
  kind: "Video" | "Writing";
  title: string;
  meta?: string;
  image?: string;
  excerpt?: string;
  bodyHtml?: string;
  embed?: { provider: "youtube"; id: string; start?: number } | { provider: "instagram"; url: string };
  link?: { href: string; label: string };
  pdf?: string;
};

const EXCERPT_LENGTH = 160;

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Plain text of converter output: tags dropped, the basic entities decoded, whitespace collapsed. */
function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

const pickEmbed = (value: unknown): ArchiveEntry["embed"] | undefined => {
  if (!value || typeof value !== "object") return undefined;
  const e = value as Record<string, unknown>;
  if (e.provider === "youtube" && typeof e.id === "string") {
    return typeof e.start === "number" ? { provider: "youtube", id: e.id, start: e.start } : { provider: "youtube", id: e.id };
  }
  if (e.provider === "instagram" && typeof e.url === "string") return { provider: "instagram", url: e.url };
  return undefined;
};

export function archiveDocToEntry(doc: Archive, bodyHtml: string | null): ArchiveEntry {
  const entry: ArchiveEntry = { kind: doc.type === "writing" ? "Writing" : "Video", title: doc.title };
  if (!isBlank(doc.creditLine)) entry.meta = doc.creditLine!;
  const image = mediaSrc(doc.image, "card") ?? (isBlank(doc.thumbnailUrl) ? null : doc.thumbnailUrl!);
  if (image) entry.image = image;
  if (!image && bodyHtml) {
    const text = plainText(bodyHtml).slice(0, EXCERPT_LENGTH);
    if (text) entry.excerpt = text;
  }
  if (bodyHtml) entry.bodyHtml = bodyHtml;
  const embed = pickEmbed(doc.embed);
  if (embed) entry.embed = embed;
  const pdf = typeof doc.pdf === "object" && doc.pdf ? doc.pdf.url : null;
  if (pdf) entry.pdf = pdf;
  if (!isBlank(doc.linkUrl)) {
    entry.link = { href: doc.linkUrl!.trim(), label: isBlank(doc.linkLabel) ? "Read more" : doc.linkLabel!.trim() };
  }
  return entry;
}

export function newsDocToEntry(doc: News, bodyHtml: string | null): ArchiveEntry {
  const entry: ArchiveEntry = {
    kind: "Writing",
    title: doc.title,
    meta: isBlank(doc.creditLine) ? `${sastYear(doc.date)} · ${categoryLabel(doc.category)}` : doc.creditLine!,
  };
  const image = mediaSrc(doc.image, "card");
  if (image) entry.image = image;
  entry.excerpt = doc.summary;
  entry.bodyHtml = bodyHtml || `<p>${escapeHtml(doc.summary)}</p>`;
  if (doc.storyType === "article" && !isBlank(doc.slug)) {
    entry.link = { href: `/news/${doc.slug}`, label: isBlank(doc.linkLabel) ? "Read the article" : doc.linkLabel!.trim() };
  } else if (doc.storyType !== "article" && !isBlank(doc.linkUrl)) {
    entry.link = { href: doc.linkUrl!.trim(), label: isBlank(doc.linkLabel) ? "Read more" : doc.linkLabel!.trim() };
  }
  return entry;
}
