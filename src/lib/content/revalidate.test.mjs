import { test } from "node:test";
import assert from "node:assert/strict";
import { pathsFor } from "./revalidate.ts";

test("pathsFor: simple kinds", () => {
  assert.deepEqual(pathsFor("events", {}), ["/"]);
  assert.deepEqual(pathsFor("archive", {}), ["/archive"]);
  assert.deepEqual(pathsFor("team", {}), ["/our-team"]);
  assert.equal(pathsFor("site-settings", {}), "all");
  assert.equal(pathsFor("media", {}), "all");
});

test("pathsFor: news link-out has no page of its own", () => {
  assert.deepEqual(pathsFor("news", { storyType: "link", alsoInArchive: false }).sort(), ["/", "/news"]);
});

test("pathsFor: renamed slug revalidates old and new pages", () => {
  assert.deepEqual(
    pathsFor("news", { storyType: "article", slug: "b", alsoInArchive: true }, { storyType: "article", slug: "a", alsoInArchive: false }).sort(),
    ["/", "/archive", "/news", "/news/a", "/news/b"],
  );
});

test("pathsFor: unticking alsoInArchive still revalidates /archive", () => {
  assert.deepEqual(
    pathsFor("news", { storyType: "link", alsoInArchive: false }, { alsoInArchive: true }).sort(),
    ["/", "/archive", "/news"],
  );
});
