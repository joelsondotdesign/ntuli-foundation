// List-table "Status" column for News, Events, Archive and Team: the same
// badges as the dashboard, rather than Payload's plain text.
//   On the site                          — published, nothing waiting
//   Draft                                — never published
//   On the site · unpublished changes    — live, with a newer draft saved
// A server cell, so it can ask whether a published version exists; only rows
// whose newest save is a draft pay for that lookup. Display only.
import type { CollectionSlug, DefaultServerCellComponentProps } from "payload";
import { PUBLISH_STATE_LABEL, publishState } from "@/lib/publishState";
import { Badge } from "./ui/badge";
import { hasPublishedVersion } from "./hasPublishedVersion";

export default async function StatusCell({ rowData, payload, collectionSlug }: DefaultServerCellComponentProps) {
  const status = rowData?._status === "draft" ? "draft" : "published";
  const live = status === "draft" && rowData?.id != null && (await hasPublishedVersion(payload, collectionSlug as CollectionSlug, rowData.id));
  const state = publishState(status, live);
  return (
    <span className="ntuli-ui">
      <Badge variant={state === "draft" ? "draft" : "live"}>{PUBLISH_STATE_LABEL[state]}</Badge>
    </span>
  );
}
