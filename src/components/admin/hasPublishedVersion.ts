// Is there a published (live) version of this document? Payload keeps the
// latest draft and the published version apart: a list or `draft: true` read
// shows the newest save, and only `draft: false` shows what visitors see.
// Used for rows whose newest save is a draft, to tell "never published" from
// "live, with changes waiting". Depth 0 and one column: this runs per row.
import type { CollectionSlug, Payload } from "payload";
import { isNotFoundError } from "@/lib/notFound";

/**
 * `fallback` is what to answer if the lookup itself fails (not "not found"):
 * the caller's best guess from the row, so a database hiccup never takes down
 * a whole list for a display badge.
 */
export async function hasPublishedVersion(
  payload: Payload,
  collection: CollectionSlug,
  id: number | string,
  fallback = false,
): Promise<boolean> {
  try {
    const doc = await payload.findByID({ collection, id, draft: false, depth: 0, select: { _status: true } });
    return (doc as { _status?: string } | null)?._status === "published";
  } catch (err) {
    if (isNotFoundError(err)) return false;
    payload.logger.error({ err, collection, id }, "Could not check whether this item is published");
    return fallback;
  }
}
