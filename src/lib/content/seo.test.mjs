import { test } from "node:test";
import assert from "node:assert/strict";
import { articleJsonLd, articleMeta, eventJsonLd, jsonLd, robotsRules, sameAsUrls, sitemapEntries } from "./seo.ts";

const image = { id: 1, url: "/story.jpg", alt: "Story" };
const override = { id: 2, url: "/share.jpg", alt: "Share" };
const doc = (seo) => ({ title: "Palestine in my heart", summary: "A short summary.", image, seo });

test("blank overrides use the headline (with site suffix), summary and story image", () => {
  for (const seo of [undefined, null, {}, { title: null, description: null, image: null }]) {
    assert.deepEqual(articleMeta(doc(seo)), {
      title: "Palestine in my heart | Ntuli Foundation",
      description: "A short summary.",
      image,
    });
  }
});

test("whitespace-only overrides count as blank", () => {
  assert.deepEqual(articleMeta(doc({ title: "   ", description: "\n\t ", image: null })), articleMeta(doc(undefined)));
});

test("each override replaces its own value only", () => {
  assert.equal(articleMeta(doc({ title: " Custom title " })).title, "Custom title | Ntuli Foundation");
  assert.equal(articleMeta(doc({ title: "Custom title" })).description, "A short summary.");
  assert.equal(articleMeta(doc({ description: " Custom description " })).description, "Custom description");
  assert.equal(articleMeta(doc({ description: "Custom" })).title, "Palestine in my heart | Ntuli Foundation");
  assert.equal(articleMeta(doc({ image: override })).image, override);
});

test("an override title already ending in the site name is not suffixed again", () => {
  assert.equal(articleMeta(doc({ title: "Custom | Ntuli Foundation" })).title, "Custom | Ntuli Foundation");
});

test("an image that is only an id (not populated) counts as no image", () => {
  assert.equal(articleMeta(doc({ image: 7 })).image, image);
  assert.equal(articleMeta({ ...doc(undefined), image: 3 }).image, null);
});

const o = "https://www.ntulifoundation.org";

test("sitemapEntries: the six pages, then one entry per published article", () => {
  assert.deepEqual(sitemapEntries(o, []).map((e) => e.url), [`${o}/`, `${o}/what-we-do`, `${o}/our-team`, `${o}/studio`, `${o}/news`, `${o}/archive`]);
  const last = sitemapEntries(o, [{ slug: "a", updatedAt: "2026-12-01T10:00:00.000Z" }]).at(-1);
  assert.equal(last.url, `${o}/news/a`);
  assert.equal(last.lastModified, "2026-12-01T10:00:00.000Z");
});

test("robotsRules: previews and other non-production deployments are kept out", () => {
  assert.equal(robotsRules("preview", o, o).rules.disallow, "/");
  assert.equal(robotsRules("preview", o, o).sitemap, undefined);
  assert.equal(robotsRules("development", undefined, o).sitemap, undefined);
});

test("robotsRules: production is closed until SITE_URL is the real site", () => {
  assert.equal(robotsRules("production", "https://x.vercel.app", o).rules.disallow, "/");
  assert.equal(robotsRules("production", "https://x.vercel.app", o).sitemap, undefined);
  assert.equal(robotsRules("production", undefined, o).rules.disallow, "/");
});

test("robotsRules: production with the real SITE_URL, or a local run, is crawlable with the sitemap", () => {
  const open = { rules: { userAgent: "*", allow: ["/", "/api/media/file/"], disallow: ["/admin", "/api", "/preview"] }, sitemap: `${o}/sitemap.xml` };
  assert.deepEqual(robotsRules("production", o, o), open);
  assert.deepEqual(robotsRules("production", `${o}/`, o), open);
  assert.deepEqual(robotsRules(undefined, undefined, o), open);
});

test("sameAsUrls: filled profiles only, blank means absent", () => {
  assert.deepEqual(sameAsUrls({ x: "https://x.com/ntulifdn", instagram: "  " }), ["https://x.com/ntulifdn"]);
  assert.deepEqual(sameAsUrls({}), []);
});

const org = { "@type": "Organization", "@id": `${o}/#organisation`, name: "Ntuli Foundation", url: `${o}/` };
const ev = (over) => ({ id: 1, title: "Open day", startDate: "2027-01-15T08:00:00.000Z", location: "Kew", actionType: "button", actionLabel: "Book", actionUrl: "https://example.org/book", ...over });

test("eventJsonLd: core fields, organiser, and a place without a hardcoded city", () => {
  const j = eventJsonLd(ev({}), o);
  assert.equal(j["@type"], "Event");
  assert.equal(j.name, "Open day");
  assert.equal(j.startDate, "2027-01-15T08:00:00.000Z");
  assert.equal(j.eventAttendanceMode, "https://schema.org/OfflineEventAttendanceMode");
  assert.equal(j.eventStatus, "https://schema.org/EventScheduled");
  assert.deepEqual(j.location, { "@type": "Place", name: "Kew", address: { "@type": "PostalAddress", addressCountry: "ZA" } });
  assert.deepEqual(j.organizer, org);
});

test("eventJsonLd: url only for a button with an https address", () => {
  assert.equal(eventJsonLd(ev({}), o).url, "https://example.org/book");
  assert.equal("url" in eventJsonLd(ev({ actionType: "label", actionUrl: null }), o), false);
  assert.equal("url" in eventJsonLd(ev({ actionUrl: "mailto:info@ntulifoundation.org" }), o), false);
  assert.equal("url" in eventJsonLd(ev({ actionType: "none", actionUrl: null }), o), false);
});

const article = (image) => ({ title: "T", summary: "S", slug: "t", date: "2026-11-01T00:00:00.000Z", updatedAt: "2026-11-02T00:00:00.000Z", image });

test("articleJsonLd: fields, and an absolute share image", () => {
  const j = articleJsonLd(article({ id: 1, url: "/api/media/file/x.webp", alt: "a" }), o);
  assert.equal(j["@type"], "NewsArticle");
  assert.equal(j.headline, "T");
  assert.equal(j.datePublished, "2026-11-01T00:00:00.000Z");
  assert.equal(j.dateModified, "2026-11-02T00:00:00.000Z");
  assert.equal(j.image, `${o}/api/media/file/x.webp`);
  assert.deepEqual(j.author, org);
  assert.deepEqual(j.publisher, { ...org, logo: { "@type": "ImageObject", url: `${o}/assets/img/logo.png` } });
  assert.equal(j.mainEntityOfPage, `${o}/news/t`);
});

test("articleJsonLd: absolute media URLs are kept, and no image means no image key", () => {
  assert.equal(articleJsonLd(article({ id: 1, url: "https://blob.example/x.webp", alt: "a" }), o).image, "https://blob.example/x.webp");
  assert.equal("image" in articleJsonLd(article(null), o), false);
  assert.equal("image" in articleJsonLd(article(5), o), false);
});

test("jsonLd: valid JSON with < escaped so a stored </script> cannot break out", () => {
  const out = jsonLd({ a: "</script><script>alert(1)</script>" });
  assert.equal(out.includes("<"), false);
  assert.deepEqual(JSON.parse(out), { a: "</script><script>alert(1)</script>" });
});
