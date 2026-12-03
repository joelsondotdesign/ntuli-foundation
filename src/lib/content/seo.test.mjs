import { test } from "node:test";
import assert from "node:assert/strict";
import { articleMeta } from "./seo.ts";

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
