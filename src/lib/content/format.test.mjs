import { test } from "node:test";
import assert from "node:assert/strict";
import {
  siteDate,
  eventDateParts,
  eventWhere,
  isUpcoming,
  isBlank,
  visibleSocials,
  mediaSrc,
  focalStyle,
  telHref,
  showEventsSection,
  showNewsSection,
  categoryLabel,
  sastYear,
} from "./format.ts";

test("siteDate renders in Johannesburg time with a lowercase month", () => {
  assert.equal(siteDate("2026-04-30T10:00:00.000Z"), "30 apr 2026");
  assert.equal(siteDate("2026-04-29T22:30:00.000Z"), "30 apr 2026"); // 00:30 SAST
});

test("eventDateParts uses the site's month table and SAST day", () => {
  assert.deepEqual(eventDateParts("2026-10-02T22:00:00.000Z"), { day: "03", monthYear: "Oct 2026" });
  assert.deepEqual(eventDateParts("2026-12-02T21:30:00.000Z"), { day: "02", monthYear: "Dec 2026" }); // 23:30 SAST
  assert.equal(eventDateParts("2026-09-10T10:00:00.000Z").monthYear, "Sep 2026"); // not "Sept"
});

test("eventWhere appends the SAST time unless it is midnight", () => {
  assert.equal(eventWhere("146 10th Road, Kew, Johannesburg", "2026-08-15T08:00:00.000Z"), "146 10th Road, Kew, Johannesburg · 10:00");
  assert.equal(eventWhere("The teaching floor, Kew · Schools programme", "2026-09-11T22:00:00.000Z"), "The teaching floor, Kew · Schools programme");
});

test("isUpcoming: later today (SAST) is still upcoming", () => {
  assert.equal(isUpcoming("2026-12-02T16:00:00.000Z", new Date("2026-12-02T08:00:00.000Z")), true);
  assert.equal(isUpcoming("2026-12-02T07:59:00.000Z", new Date("2026-12-02T08:00:00.000Z")), false);
});

test("isUpcoming: a date-only (00:00 SAST) event stays upcoming all that day", () => {
  assert.equal(isUpcoming("2026-12-01T22:00:00.000Z", new Date("2026-12-02T08:00:00.000Z")), true);
  assert.equal(isUpcoming("2026-12-01T22:00:00.000Z", new Date("2026-12-02T22:30:00.000Z")), false);
});

test("isBlank treats null, undefined, empty and whitespace as blank", () => {
  assert.equal(isBlank(null), true);
  assert.equal(isBlank(undefined), true);
  assert.equal(isBlank("  "), true);
  assert.equal(isBlank("x"), false);
});

test("visibleSocials drops blanks, trims, labels, and keeps a fixed order", () => {
  assert.deepEqual(visibleSocials({ x: "https://x.com/ntulifdn", instagram: "", youtube: "   ", facebook: null }).map((s) => s.key), ["x"]);
  assert.equal(visibleSocials({ x: " https://x.com/ntulifdn " })[0].href, "https://x.com/ntulifdn");
  assert.equal(visibleSocials({ x: "a" })[0].label, "The Ntuli Foundation on X");
  assert.equal(visibleSocials({ linkedin: "https://linkedin.com/company/x" })[0].label, "The Ntuli Foundation on LinkedIn");
  assert.deepEqual(visibleSocials({ linkedin: "a", x: "b", youtube: "c" }).map((s) => s.key), ["x", "youtube", "linkedin"]);
});

test("mediaSrc picks the size, falls back to url, and ignores unpopulated relations", () => {
  assert.equal(mediaSrc({ url: "/a.webp", sizes: { card: { url: "/a-1024.webp" } } }, "card"), "/a-1024.webp");
  assert.equal(mediaSrc({ url: "/a.webp", sizes: { card: { url: null } } }, "card"), "/a.webp");
  assert.equal(mediaSrc({ url: "/a.webp" }), "/a.webp");
  // On Vercel the URLs are absolute Blob CDN addresses; they pass through unchanged.
  const blob = "https://store.public.blob.vercel-storage.com";
  assert.equal(mediaSrc({ url: `${blob}/a.webp`, sizes: { card: { url: `${blob}/a-1024.webp` } } }, "card"), `${blob}/a-1024.webp`);
  assert.equal(mediaSrc({ url: `${blob}/a.webp` }, "hero"), `${blob}/a.webp`);
  assert.equal(mediaSrc(12), null);
  assert.equal(mediaSrc(null), null);
  assert.equal(mediaSrc(undefined), null);
});

test("focalStyle is undefined for centre or missing, else an objectPosition", () => {
  assert.equal(focalStyle({ focalX: 50, focalY: 50 }), undefined);
  assert.equal(focalStyle({}), undefined);
  assert.equal(focalStyle(7), undefined);
  assert.deepEqual(focalStyle({ focalX: 30, focalY: 20 }), { objectPosition: "30% 20%" });
});

test("telHref strips formatting", () => {
  assert.equal(telHref("+27 83 459 3423"), "tel:+27834593423");
});

test("section visibility: events default off and auto-hide, news default on", () => {
  assert.equal(showEventsSection(true, 0), false);
  assert.equal(showEventsSection(null, 2), false);
  assert.equal(showEventsSection(true, 2), true);
  assert.equal(showNewsSection(null, 3), true);
  assert.equal(showNewsSection(true, 0), false);
  assert.equal(showNewsSection(false, 3), false);
});

test("visibleSocials labels all five networks with the full accessible name, in order", () => {
  const all = { x: "a", instagram: "b", youtube: "c", facebook: "d", linkedin: "e" };
  assert.deepEqual(visibleSocials(all).map((s) => s.label), [
    "The Ntuli Foundation on X",
    "The Ntuli Foundation on Instagram",
    "The Ntuli Foundation on YouTube",
    "The Ntuli Foundation on Facebook",
    "The Ntuli Foundation on LinkedIn",
  ]);
});

test("categoryLabel maps all five categories and falls back safely", () => {
  assert.equal(categoryLabel("book"), "Book");
  assert.equal(categoryLabel("exhibition"), "Exhibition");
  assert.equal(categoryLabel("opinion"), "Opinion");
  assert.equal(categoryLabel("interview"), "Interview");
  assert.equal(categoryLabel("announcement"), "Announcement");
  assert.equal(categoryLabel("podcast"), "podcast");
  assert.equal(categoryLabel(null), "");
  assert.equal(categoryLabel(undefined), "");
  assert.equal(categoryLabel("  "), "");
});

test("sastYear reads the year in Johannesburg time", () => {
  assert.equal(sastYear("2025-12-31T21:59:59.000Z"), "2025");
  assert.equal(sastYear("2025-12-31T22:00:00.000Z"), "2026");
});
