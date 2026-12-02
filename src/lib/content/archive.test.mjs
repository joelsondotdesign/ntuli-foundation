import { test } from "node:test";
import assert from "node:assert/strict";
import { archiveDocToEntry, newsDocToEntry } from "./archive.ts";

test("archiveDocToEntry maps a video with a YouTube thumbnail", () => {
  const video = { type: "video", title: "Eating my Art", creditLine: "Documentary · HISTORY AFRICA", embed: { provider: "youtube", id: "EQwz7M7ZlqM", start: 44 }, thumbnailUrl: "https://i.ytimg.com/vi/EQwz7M7ZlqM/hqdefault.jpg", image: null };
  assert.deepEqual(archiveDocToEntry(video, "<p>x</p>"), { kind: "Video", title: "Eating my Art", meta: "Documentary · HISTORY AFRICA", image: "https://i.ytimg.com/vi/EQwz7M7ZlqM/hqdefault.jpg", embed: { provider: "youtube", id: "EQwz7M7ZlqM", start: 44 }, bodyHtml: "<p>x</p>" });
});

test("archiveDocToEntry: Instagram-only without an image is a text card with an excerpt", () => {
  const insta = archiveDocToEntry({ type: "video", title: "Reel", embed: { provider: "instagram", url: "https://www.instagram.com/reel/abc" }, thumbnailUrl: null, image: null }, "<p>Studio afternoon.</p>");
  assert.equal(insta.image, undefined);
  assert.equal(insta.excerpt, "Studio afternoon.");
  assert.ok(!("image" in insta));
});

test("archiveDocToEntry: pdf, blank link, link label default, long excerpt", () => {
  const pdf = archiveDocToEntry({ type: "writing", title: "Essay", pdf: { url: "/api/media/file/essay.pdf" }, linkUrl: " ", image: null }, null);
  assert.equal(pdf.pdf, "/api/media/file/essay.pdf");
  assert.equal(pdf.link, undefined);
  assert.ok(!("link" in pdf) && !("bodyHtml" in pdf) && !("excerpt" in pdf));
  const l = archiveDocToEntry({ type: "writing", title: "E", linkUrl: "https://x.org", image: null }, null);
  assert.deepEqual(l.link, { href: "https://x.org", label: "Read more" });
  const long = archiveDocToEntry({ type: "writing", title: "E", image: null }, `<p>${"a ".repeat(200)}&amp; b</p><p>c</p>`);
  assert.equal(long.excerpt.length, 160);
  assert.equal(archiveDocToEntry({ type: "writing", title: "E", image: null }, "<p>Tom &amp; Jerry</p>\n<p>x</p>").excerpt, "Tom & Jerry x");
});

test("archiveDocToEntry: uploaded image wins, card size, no excerpt", () => {
  const e = archiveDocToEntry({ type: "video", title: "V", image: { url: "/i.webp", sizes: { card: { url: "/i-c.webp" } } }, thumbnailUrl: "https://t" }, "<p>x</p>");
  assert.equal(e.image, "/i-c.webp");
  assert.ok(!("excerpt" in e));
});

const news = { title: "Palestine in My Heart: a new poetry collection by Pitika Ntuli", date: "2026-04-30T10:00:00.000Z", category: "book", summary: "A new poetry collection.", storyType: "link", linkUrl: "https://www.amazon.fr/x", linkLabel: "View the book", creditLine: "2026 · Poetry collection · Botsotso", image: { url: "/b.webp", sizes: { card: { url: "/b-1024.webp" } } } };

test("newsDocToEntry maps a link story", () => {
  assert.deepEqual(newsDocToEntry(news, null), { kind: "Writing", title: news.title, meta: "2026 · Poetry collection · Botsotso", image: "/b-1024.webp", excerpt: "A new poetry collection.", bodyHtml: "<p>A new poetry collection.</p>", link: { href: "https://www.amazon.fr/x", label: "View the book" } });
});

test("newsDocToEntry defaults meta, article link, escaping", () => {
  assert.equal(newsDocToEntry({ ...news, creditLine: null }, null).meta, "2026 · Book");
  assert.equal(newsDocToEntry({ ...news, creditLine: null, date: "2025-12-31T23:30:00.000Z" }, null).meta, "2026 · Book"); // SAST year
  assert.deepEqual(newsDocToEntry({ ...news, storyType: "article", slug: "p", linkLabel: null }, "<p>Body</p>").link, { href: "/news/p", label: "Read the article" });
  assert.equal(newsDocToEntry({ ...news, summary: "<b>&" }, null).bodyHtml, "<p>&lt;b&gt;&amp;</p>");
});
