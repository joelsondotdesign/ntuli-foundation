import type { Media, SiteSetting } from "../../payload-types";

const TZ = "Africa/Johannesburg";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const formatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  year: "numeric",
  month: "numeric",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

type Parts = { year: string; month: number; day: string; hour: string; minute: string };

function parts(iso: string | Date): Parts {
  const p: Record<string, string> = {};
  for (const part of formatter.formatToParts(new Date(iso))) p[part.type] = part.value;
  return { year: p.year, month: Number(p.month), day: p.day, hour: p.hour, minute: p.minute };
}

const isMidnight = (p: Parts) => p.hour === "00" && p.minute === "00";

/** "30 apr 2026", in Johannesburg time. */
export function siteDate(iso: string): string {
  const p = parts(iso);
  return `${p.day} ${MONTHS[p.month - 1].toLowerCase()} ${p.year}`;
}

/** The four-digit year in Johannesburg time. */
export function sastYear(iso: string): string {
  return parts(iso).year;
}

export function eventDateParts(iso: string): { day: string; monthYear: string } {
  const p = parts(iso);
  return { day: p.day, monthYear: `${MONTHS[p.month - 1]} ${p.year}` };
}

/** Location, plus " · HH:mm" unless the event is at 00:00 (date only). */
export function eventWhere(location: string, iso: string): string {
  const p = parts(iso);
  return isMidnight(p) ? location : `${location} · ${p.hour}:${p.minute}`;
}

/** Timed events are upcoming until they start; date-only events until their day ends. */
export function isUpcoming(iso: string, now: Date): boolean {
  const p = parts(iso);
  if (!isMidnight(p)) return new Date(iso).getTime() >= now.getTime();
  const n = parts(now);
  const key = (x: Parts) => `${x.year}-${String(x.month).padStart(2, "0")}-${x.day}`;
  return key(p) >= key(n);
}

export function isBlank(v: string | null | undefined): boolean {
  return v == null || v.trim() === "";
}

type SocialKey = "x" | "instagram" | "youtube" | "facebook" | "linkedin";

const SOCIALS: Array<{ key: SocialKey; label: string }> = [
  { key: "x", label: "The Ntuli Foundation on X" },
  { key: "instagram", label: "The Ntuli Foundation on Instagram" },
  { key: "youtube", label: "The Ntuli Foundation on YouTube" },
  { key: "facebook", label: "The Ntuli Foundation on Facebook" },
  { key: "linkedin", label: "The Ntuli Foundation on LinkedIn" },
];

export function visibleSocials(s: Partial<SiteSetting>): Array<{ key: SocialKey; href: string; label: string }> {
  const out: Array<{ key: SocialKey; href: string; label: string }> = [];
  for (const { key, label } of SOCIALS) {
    const value = s[key];
    if (!isBlank(value)) out.push({ key, href: value!.trim(), label });
  }
  return out;
}

export function mediaSrc(m: number | Media | null | undefined, size?: "thumb" | "card" | "hero"): string | null {
  if (m == null || typeof m === "number") return null;
  return (size && m.sizes?.[size]?.url) || m.url || null;
}

/** objectPosition from the focal point; undefined when centred or unset. */
export function focalStyle(m: number | Media | null | undefined): { objectPosition: string } | undefined {
  if (m == null || typeof m === "number") return undefined;
  const x = m.focalX ?? 50;
  const y = m.focalY ?? 50;
  if (x === 50 && y === 50) return undefined;
  return { objectPosition: `${x}% ${y}%` };
}

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/** Off unless switched on, and hidden when there is nothing to show. */
export function showEventsSection(showHomeEvents: boolean | null | undefined, upcoming: number): boolean {
  return showHomeEvents === true && upcoming > 0;
}

/** On unless switched off, and hidden when there is nothing to show. */
export function showNewsSection(showHomeNews: boolean | null | undefined, stories: number): boolean {
  return showHomeNews !== false && stories > 0;
}

const CATEGORY_LABELS: Record<string, string> = {
  book: "Book",
  exhibition: "Exhibition",
  opinion: "Opinion",
  interview: "Interview",
  announcement: "Announcement",
};

/** Chip text for a news category; unknown values fall back to the raw value, blank to "". */
export function categoryLabel(value: string | null | undefined): string {
  if (isBlank(value)) return "";
  return CATEGORY_LABELS[value!] ?? value!;
}
