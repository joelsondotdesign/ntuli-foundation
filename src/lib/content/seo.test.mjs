import { test } from "node:test";
import assert from "node:assert/strict";
import { articleMeta, robotsRules, sitemapEntries } from "./seo.ts";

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
  assert.equal(robotsRules("preview", o).rules.disallow, "/");
  assert.equal(robotsRules("preview", o).sitemap, undefined);
  assert.equal(robotsRules("development", o).sitemap, undefined);
});

test("robotsRules: production (or not on Vercel) is crawlable, with the sitemap", () => {
  assert.deepEqual(robotsRules("production", o), { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/preview"] }, sitemap: `${o}/sitemap.xml` });
  assert.equal(robotsRules(undefined, o).sitemap, `${o}/sitemap.xml`);
});
