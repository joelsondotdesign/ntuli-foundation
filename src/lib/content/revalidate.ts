import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, GlobalAfterChangeHook } from "payload";

export type Revalidatable = "news" | "events" | "archive" | "team" | "media" | "site-settings";

/** A literal path, or a route pattern with the type Next needs to match it. */
export type RevalidateTarget = string | { path: string; type: "page" | "layout" };

/*
 * Every article page at once. Next tags a page with its route file path,
 * route group included (`_N_T_/(site)/news/[slug]/page` in the build's
 * .meta files), so the pattern must name the group too: "/news/[slug]"
 * would match nothing.
 */
export const ARTICLE_PAGES: RevalidateTarget = { path: "/(site)/news/[slug]", type: "page" };

/**
 * Which paths a change of this kind affects. Pure.
 *
 * News deliberately ignores the document: Payload's `previousDoc` is the
 * latest *version*, which may be a saved draft rather than what is live. A
 * story whose "Also list in the Archive" was unticked (or slug renamed, or
 * type switched) in a draft, then published, shows no difference between
 * `doc` and `previousDoc`, yet the live pages still carry the old state. So
 * every news change refreshes the Archive and all article pages; at this
 * size that costs nothing.
 */
export function pathsFor(kind: Revalidatable): RevalidateTarget[] | "all" {
  switch (kind) {
    case "events":
      return ["/"];
    case "archive":
      return ["/archive"];
    case "team":
      return ["/our-team"];
    case "media":
    case "site-settings":
      return "all";
    case "news":
      return ["/", "/news", "/archive", "/sitemap.xml", ARTICLE_PAGES];
  }
}

const label = (t: RevalidateTarget) => (typeof t === "string" ? t : `${t.path} (${t.type})`);

type RevalidatePath = (path: string, type?: "page" | "layout") => void;

/**
 * Never throws: hooks also run from `payload run` scripts, where Next's
 * cache is absent and revalidatePath throws. Each path is tried on its own,
 * so one failure cannot stop the rest from refreshing.
 */
export async function revalidate(paths: RevalidateTarget[] | "all", impl?: RevalidatePath): Promise<void> {
  // Imported lazily so this module also loads outside Next (unit tests,
  // `payload run` scripts), where next/cache is unavailable or throws.
  // Awaited by the hooks: Next flushes pending revalidations once the route
  // handler returns, so a revalidatePath call made after that is lost.
  // `impl` stands in for Next's revalidatePath in unit tests only.
  let revalidatePath: RevalidatePath;
  try {
    revalidatePath = impl ?? (await import("next/cache")).revalidatePath;
  } catch (err) {
    console.error("[revalidate] next/cache unavailable:", err instanceof Error ? err.message : err);
    return;
  }
  const targets: RevalidateTarget[] = paths === "all" ? [{ path: "/", type: "layout" }] : paths;
  for (const t of targets) {
    try {
      if (typeof t === "string") revalidatePath(t);
      else revalidatePath(t.path, t.type);
    } catch (err) {
      console.error(`[revalidate] ${label(t)} failed:`, err instanceof Error ? err.message : err);
    }
  }
}

type Ctx = { context?: Record<string, unknown> };
const skipped = (req: Ctx) => Boolean(req?.context?.disableRevalidate);

export function revalidateHooks(kind: Revalidatable, impl?: RevalidatePath): {
  afterChange: CollectionAfterChangeHook[] & GlobalAfterChangeHook[];
  afterDelete: CollectionAfterDeleteHook[];
} {
  const afterChange: CollectionAfterChangeHook & GlobalAfterChangeHook = async ({ doc, req }) => {
    if (skipped(req)) return doc;
    await revalidate(pathsFor(kind), impl);
    return doc;
  };
  const afterDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
    if (skipped(req)) return doc;
    await revalidate(pathsFor(kind), impl);
    return doc;
  };
  return { afterChange: [afterChange], afterDelete: [afterDelete] };
}
