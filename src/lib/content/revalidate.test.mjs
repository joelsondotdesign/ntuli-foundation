import { test } from "node:test";
import assert from "node:assert/strict";
import { ARTICLE_PAGES, pathsFor, revalidate, revalidateHooks } from "./revalidate.ts";

test("pathsFor: simple kinds", () => {
  assert.deepEqual(pathsFor("events"), ["/"]);
  assert.deepEqual(pathsFor("archive"), ["/archive"]);
  assert.deepEqual(pathsFor("team"), ["/our-team"]);
  assert.equal(pathsFor("site-settings"), "all");
  assert.equal(pathsFor("media"), "all");
});

test("pathsFor: every news change refreshes home, news, archive and all article pages", () => {
  // The route group is part of the pattern: Next tags the page as
  // _N_T_/(site)/news/[slug]/page.
  assert.deepEqual(ARTICLE_PAGES, { path: "/(site)/news/[slug]", type: "page" });
  assert.deepEqual(pathsFor("news"), ["/", "/news", "/archive", "/sitemap.xml", ARTICLE_PAGES]);
});

/** A stand-in for Next's revalidatePath that records each call. */
function recorder(failOn) {
  const calls = [];
  const fn = (path, type) => {
    calls.push(type ? `${path} ${type}` : path);
    if (path === failOn) throw new Error("boom");
  };
  return { fn, calls };
}

async function quietErrors(fn) {
  const orig = console.error;
  const errors = [];
  console.error = (...a) => errors.push(a.map(String).join(" "));
  try {
    await fn();
  } finally {
    console.error = orig;
  }
  return errors;
}

test("revalidate: literal paths, route patterns with their type, and 'all'", async () => {
  const r = recorder();
  await revalidate(["/", ARTICLE_PAGES], r.fn);
  await revalidate("all", r.fn);
  assert.deepEqual(r.calls, ["/", "/(site)/news/[slug] page", "/ layout"]);
});

test("revalidate: one failing path is logged with console.error and the rest still run", async () => {
  const r = recorder("/news");
  const errors = await quietErrors(() => assert.doesNotReject(revalidate(["/", "/news", "/archive"], r.fn)));
  assert.deepEqual(r.calls, ["/", "/news", "/archive"]);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /\[revalidate\] \/news failed: boom/);
});

test("revalidate resolves (never rejects) outside Next, logging with console.error", async () => {
  const errors = await quietErrors(async () => {
    await assert.doesNotReject(revalidate(["/"]));
    await assert.doesNotReject(revalidate("all"));
  });
  assert.equal(errors.length, 2); // attempted, failed, logged
});

test("draft then publish: the publish refreshes /archive and every article page", async () => {
  // The editor unticks "Also list in the Archive" and renames the article's
  // slug, saves a draft, then publishes. Payload's previousDoc is that draft,
  // so doc and previousDoc agree, though the live site still shows the story
  // in the Archive and at its old address.
  const draft = { storyType: "article", slug: "new-name", alsoInArchive: false, _status: "draft" };
  const published = { ...draft, _status: "published" };
  const r = recorder();
  const { afterChange } = revalidateHooks("news", r.fn);
  assert.equal(await afterChange[0]({ doc: published, previousDoc: draft, req: { context: {} }, context: {} }), published);
  assert.ok(r.calls.includes("/archive"), "refreshes /archive");
  assert.ok(r.calls.includes("/(site)/news/[slug] page"), "refreshes every article page, including the old address");
  assert.ok(r.calls.includes("/news") && r.calls.includes("/"));
});

test("draft then publish: switching an article to a link-out refreshes the article pages", async () => {
  const draft = { storyType: "link", slug: null, alsoInArchive: false, _status: "draft" };
  const r = recorder();
  await revalidateHooks("news", r.fn).afterChange[0]({ doc: { ...draft, _status: "published" }, previousDoc: draft, req: { context: {} }, context: {} });
  assert.ok(r.calls.includes("/(site)/news/[slug] page"));
});

test("deleting a story refreshes the same paths", async () => {
  const r = recorder();
  await revalidateHooks("news", r.fn).afterDelete[0]({ doc: { storyType: "link", alsoInArchive: false }, req: { context: {} }, context: {} });
  assert.deepEqual(r.calls, ["/", "/news", "/archive", "/sitemap.xml", "/(site)/news/[slug] page"]);
});

test("hooks skip revalidation entirely when context.disableRevalidate is set", async () => {
  const r = recorder();
  const { afterChange, afterDelete } = revalidateHooks("news", r.fn);
  const doc = { storyType: "article", slug: "a" };
  const ctx = { context: { disableRevalidate: true } };
  assert.equal(await afterChange[0]({ doc, previousDoc: doc, req: ctx, context: ctx.context }), doc);
  assert.equal(await afterDelete[0]({ doc, req: ctx, context: ctx.context }), doc);
  assert.equal(r.calls.length, 0);
  // Control: without the flag the hook does attempt revalidation.
  await afterChange[0]({ doc, previousDoc: doc, req: { context: {} }, context: {} });
  assert.ok(r.calls.length > 0);
});
