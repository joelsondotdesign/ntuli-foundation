"use client";
// List-table "Status" column for News, Events and Archive: the same badges as
// the dashboard ("On the site" / "Draft"), rather than Payload's plain text.
// Display only — it reads the row's own _status and stores nothing.
import type { DefaultCellComponentProps } from "payload";
import { Badge } from "./ui/badge";

export default function StatusCell({ rowData }: DefaultCellComponentProps) {
  const draft = rowData?._status === "draft";
  return (
    <span className="ntuli-ui">
      <Badge variant={draft ? "draft" : "live"}>{draft ? "Draft" : "On the site"}</Badge>
    </span>
  );
}
