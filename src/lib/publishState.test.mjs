import { test } from "node:test";
import assert from "node:assert/strict";
import { publishState } from "./publishState.ts";

test("a draft that was never published is a draft", () => {
  assert.equal(publishState("draft", false), "draft");
});

test("a draft saved on top of a published version is live with changes", () => {
  assert.equal(publishState("draft", true), "changes");
});

test("a published item is live", () => {
  assert.equal(publishState("published", true), "live");
  assert.equal(publishState("published", false), "live");
});

test("a missing status counts as live (collections without drafts)", () => {
  assert.equal(publishState(null, false), "live");
  assert.equal(publishState(undefined, false), "live");
});
