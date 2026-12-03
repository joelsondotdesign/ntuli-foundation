import { test } from "node:test";
import assert from "node:assert/strict";
import { exitPreviewHref, loginForPreviewHref, newsPreviewPath, previewHref, safePreviewPath } from "./preview.ts";

test("an ordinary site path is kept, query string included", () => {
  assert.equal(safePreviewPath("/"), "/");
  assert.equal(safePreviewPath("/news"), "/news");
  assert.equal(safePreviewPath("/news/x"), "/news/x");
  assert.equal(safePreviewPath("/news/x?y=1"), "/news/x?y=1");
  assert.equal(safePreviewPath("/our-team#founders"), "/our-team#founders");
});

test("nothing given falls back to the home page", () => {
  assert.equal(safePreviewPath(null), "/");
  assert.equal(safePreviewPath(""), "/");
});

test("protocol-relative addresses to another site are refused", () => {
  assert.equal(safePreviewPath("//evil.example"), "/");
  assert.equal(safePreviewPath("//evil.example/news"), "/");
  assert.equal(safePreviewPath("///evil.example"), "/");
});

test("backslashes are refused anywhere (browsers read them as slashes)", () => {
  assert.equal(safePreviewPath("/\\evil.example"), "/");
  assert.equal(safePreviewPath("\\\\evil.example"), "/");
  assert.equal(safePreviewPath("/news\\x"), "/");
});

test("absolute addresses and schemes are refused", () => {
  assert.equal(safePreviewPath("https://evil.example"), "/");
  assert.equal(safePreviewPath("http://evil.example/news"), "/");
  assert.equal(safePreviewPath("javascript:alert(1)"), "/");
  assert.equal(safePreviewPath("data:text/html,hi"), "/");
});

test("anything not starting with a slash is refused", () => {
  assert.equal(safePreviewPath("news/x"), "/");
  assert.equal(safePreviewPath(" /news"), "/");
  assert.equal(safePreviewPath("evil.example"), "/");
});

test("control characters and whitespace that URL parsers strip are refused", () => {
  // "/\t/evil.example" parses as "//evil.example" — a different site.
  assert.equal(safePreviewPath("/\t/evil.example"), "/");
  assert.equal(safePreviewPath("/\n/evil.example"), "/");
  assert.equal(safePreviewPath("/\r/evil.example"), "/");
  assert.equal(safePreviewPath("/news x"), "/");
});

test("percent-encoded slashes or backslashes straight after the first slash are refused", () => {
  assert.equal(safePreviewPath("/%2F%2Fevil.example"), "/");
  assert.equal(safePreviewPath("/%2fevil.example"), "/");
  assert.equal(safePreviewPath("/%5Cevil.example"), "/");
});

test("the preview link carries the path as one encoded parameter", () => {
  assert.equal(previewHref("/news/a-story"), "/preview?path=%2Fnews%2Fa-story");
  assert.equal(previewHref("/"), "/preview?path=%2F");
});

test("the exit link carries the path the same way", () => {
  assert.equal(exitPreviewHref("/news/a-story"), "/preview/exit?path=%2Fnews%2Fa-story");
});

test("signing in first returns the editor to the same preview", () => {
  assert.equal(
    loginForPreviewHref("/news/a-story"),
    "/admin/login?redirect=%2Fpreview%3Fpath%3D%252Fnews%252Fa-story",
  );
  // Round trip: what the login page reads back is the preview link itself.
  const redirect = new URL(loginForPreviewHref("/news/x?y=1"), "http://localhost").searchParams.get("redirect");
  assert.equal(redirect, previewHref("/news/x?y=1"));
  assert.equal(new URL(redirect, "http://localhost").searchParams.get("path"), "/news/x?y=1");
});

test("a News article previews at its own page; a link-out story on the News page", () => {
  assert.equal(newsPreviewPath({ storyType: "article", slug: "a-story" }), "/news/a-story");
  assert.equal(newsPreviewPath({ storyType: "link", slug: null }), "/news");
  // An article that has no slug yet (nothing usable in the title) has no page to show.
  assert.equal(newsPreviewPath({ storyType: "article", slug: null }), "/news");
  assert.equal(newsPreviewPath({ storyType: "article", slug: "" }), "/news");
});
