import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, GlobalAfterChangeHook } from "payload";

export type Revalidatable = "news" | "events" | "archive" | "team" | "media" | "site-settings";

type Doc = Record<string, unknown>;

function newsPaths(doc: Doc | null | undefined): string[] {
  if (!doc) return [];
  const paths = ["/", "/news"];
  // A link-out story has no page of its own; only an article does.
  if (doc.storyType === "article" && typeof doc.slug === "string" && doc.slug) paths.push(`/news/${doc.slug}`);
  if (doc.alsoInArchive) paths.push("/archive");
  return paths;
}

/** Which paths are affected by a change to `doc` (and its previous state). Pure. */
export function pathsFor(kind: Revalidatable, doc: Doc, prev?: Doc | null): string[] | "all" {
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
      // Union with the previous state: a renamed slug or an unticked
      // "also in archive" must refresh the page the story just left.
      return [...new Set([...newsPaths(doc), ...newsPaths(prev)])];
  }
}

/**
 * Never throws: hooks also run from `payload run` scripts, where Next's
 * cache is absent and revalidatePath throws.
 */
export async function revalidate(paths: string[] | "all"): Promise<void> {
  // Imported lazily so this module also loads outside Next (unit tests,
  // `payload run` scripts), where next/cache is unavailable or throws.
  // Awaited by the hooks: Next flushes pending revalidations once the route
  // handler returns, so a revalidatePath call made after that is lost.
  try {
    const { revalidatePath } = await import("next/cache");
    if (paths === "all") revalidatePath("/", "layout");
    else for (const p of paths) revalidatePath(p);
  } catch (err) {
    console.warn("[revalidate] skipped:", err instanceof Error ? err.message : err);
  }
}

type Ctx = { context?: Record<string, unknown> };
const skipped = (req: Ctx) => Boolean(req?.context?.disableRevalidate);

export function revalidateHooks(kind: Revalidatable): {
  afterChange: CollectionAfterChangeHook[] & GlobalAfterChangeHook[];
  afterDelete: CollectionAfterDeleteHook[];
} {
  const afterChange: CollectionAfterChangeHook & GlobalAfterChangeHook = async ({ doc, previousDoc, req }) => {
    if (skipped(req)) return doc;
    await revalidate(pathsFor(kind, doc as Doc, previousDoc as Doc | undefined));
    return doc;
  };
  const afterDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
    if (skipped(req)) return doc;
    // No previousDoc on delete: the deleted doc is the previous state.
    await revalidate(pathsFor(kind, doc as Doc, doc as Doc));
    return doc;
  };
  return { afterChange: [afterChange], afterDelete: [afterDelete] };
}
