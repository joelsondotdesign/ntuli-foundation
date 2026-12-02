import { test } from "node:test";
import assert from "node:assert/strict";
import { internalDocToHref, linkHref } from "./richtext.ts";

const news = (value) => ({ linkType: "internal", doc: { relationTo: "news", value } });

test("internal link to an article goes to its page", () => {
  assert.equal(linkHref(news({ storyType: "article", slug: "palestine-in-my-heart" })), "/news/palestine-in-my-heart");
});

test("internal link to a link-out story goes where the story links", () => {
  assert.equal(linkHref(news({ storyType: "link", linkUrl: "https://example.org/review" })), "https://example.org/review");
  assert.equal(linkHref(news({ storyType: "link", linkUrl: "javascript:alert(1)" })), null);
});

test("unresolvable internal links render as text (null)", () => {
  assert.equal(linkHref(news(42)), null); // not populated: e.g. the story is not published
  assert.equal(linkHref(news({ storyType: "article", slug: null })), null);
  assert.equal(linkHref({ linkType: "internal", doc: { relationTo: "media", value: { url: "/x.jpg" } } }), null);
  assert.equal(linkHref({ linkType: "internal", doc: null }), null);
  assert.equal(internalDocToHref(undefined), null);
});

test("custom links are sanitised", () => {
  assert.equal(linkHref({ linkType: "custom", url: "https://ntulifoundation.org" }), "https://ntulifoundation.org");
  assert.equal(linkHref({ linkType: "custom", url: "mailto:info@example.org" }), "mailto:info@example.org");
  assert.equal(linkHref({ linkType: "custom", url: "/news" }), "/news");
  assert.equal(linkHref({ linkType: "custom", url: "javascript:alert(1)" }), null);
  assert.equal(linkHref({ linkType: "custom", url: " JaVa\tScRiPt:alert(1)" }), null);
  assert.equal(linkHref({ linkType: "custom", url: "data:text/html,<script>alert(1)</script>" }), null);
  assert.equal(linkHref({ linkType: "custom", url: "" }), null);
  assert.equal(linkHref({ url: "https://example.org" }), "https://example.org"); // autolink: no linkType
  assert.equal(linkHref(undefined), null);
});
