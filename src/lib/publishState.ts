/**
 * What an editor should be told about an item that can be published.
 *
 *  - "live"    — on the site, nothing waiting.
 *  - "draft"   — never published; not on the site.
 *  - "changes" — on the site, with a newer draft saved on top that visitors
 *                can't see yet.
 *
 * `latestStatus` is the status of the newest version (what the admin list and
 * `find({ draft: true })` return); `hasPublishedVersion` is whether the main
 * document is published (`findByID({ draft: false })`). A collection without
 * drafts has no status, which counts as live.
 */
export type PublishState = "live" | "draft" | "changes";

export function publishState(
  latestStatus: "draft" | "published" | null | undefined,
  hasPublishedVersion: boolean,
): PublishState {
  if (latestStatus !== "draft") return "live";
  return hasPublishedVersion ? "changes" : "draft";
}

export const PUBLISH_STATE_LABEL: Record<PublishState, string> = {
  live: "On the site",
  draft: "Draft",
  changes: "On the site · unpublished changes",
};
