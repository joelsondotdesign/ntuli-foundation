// Is there a published (live) version of this document? Payload keeps the
// latest draft and the published version apart: a list or `draft: true` read
// shows the newest save, and only `draft: false` shows what visitors see.
// Used for rows whose newest save is a draft, to tell "never published" from
// "live, with changes waiting". Depth 0 and one column: this runs per row.
import type { CollectionSlug, Payload } from "payload";

export async function hasPublishedVersion(payload: Payload, collection: CollectionSlug, id: number | string): Promise<boolean> {
  try {
    const doc = await payload.findByID({ collection, id, draft: false, depth: 0, select: { _status: true } });
    return (doc as { _status?: string } | null)?._status === "published";
  } catch {
    // No main document (never published) throws a not-found error.
    return false;
  }
}
