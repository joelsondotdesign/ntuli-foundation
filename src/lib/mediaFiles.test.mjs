import { test } from "node:test";
import assert from "node:assert/strict";
import { mediaFiles } from "./mediaFiles.ts";

test("the original and every generated size, skipping sizes without a file", () => {
  assert.deepEqual(
    mediaFiles({ filename: "a.webp", sizes: { thumb: { filename: "a-640x452.webp" }, card: { filename: null } } }),
    ["a.webp", "a-640x452.webp"],
  );
});

test("a size that reuses the original's file is listed once", () => {
  assert.deepEqual(
    mediaFiles({ filename: "a.webp", sizes: { thumb: { filename: "a.webp" }, hero: { filename: "a-1920x1365.webp" }, card: { filename: "a-1920x1365.webp" } } }),
    ["a.webp", "a-1920x1365.webp"],
  );
});

test("a PDF has no sizes; a row with no filename gives nothing", () => {
  assert.deepEqual(mediaFiles({ filename: "report.pdf" }), ["report.pdf"]);
  assert.deepEqual(mediaFiles({ filename: null, sizes: { thumb: { filename: "x.webp" } } }), ["x.webp"]);
  assert.deepEqual(mediaFiles({}), []);
});
