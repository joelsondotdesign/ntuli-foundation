import { test } from "node:test";
import assert from "node:assert/strict";
import { pathsFor, revalidate, revalidateHooks } from "./revalidate.ts";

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

// Outside Next, revalidatePath throws; revalidate() catches and console.warns.
// So a warn is the observable signal that revalidation was attempted.
async function withWarnSpy(fn) {
  const orig = console.warn;
  const calls = [];
  console.warn = (...a) => calls.push(a);
  try {
    await fn();
  } finally {
    console.warn = orig;
  }
  return calls;
}

test("revalidate resolves (never rejects) outside Next", async () => {
  const calls = await withWarnSpy(async () => {
    await assert.doesNotReject(revalidate(["/"]));
    await assert.doesNotReject(revalidate("all"));
  });
  assert.equal(calls.length, 2); // attempted, failed, logged
});

test("hooks skip revalidation entirely when context.disableRevalidate is set", async () => {
  const { afterChange, afterDelete } = revalidateHooks("news");
  const doc = { storyType: "article", slug: "a" };
  const skipped = await withWarnSpy(async () => {
    const r = { context: { disableRevalidate: true } };
    assert.equal(await afterChange[0]({ doc, previousDoc: doc, req: r, context: r.context }), doc);
    assert.equal(await afterDelete[0]({ doc, req: r, context: r.context }), doc);
  });
  assert.equal(skipped.length, 0);
  // Control: without the flag the hook does attempt revalidation.
  const attempted = await withWarnSpy(async () => {
    await afterChange[0]({ doc, previousDoc: doc, req: { context: {} }, context: {} });
  });
  assert.ok(attempted.length > 0);
});
