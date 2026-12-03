"use client";

import { usePathname } from "next/navigation";
import { exitPreviewHref } from "@/lib/preview";

/**
 * Shown by SiteChrome only while a signed-in editor is previewing. A plain
 * link, not next/link, so nothing prefetches /preview/exit and switches
 * preview off before the editor asks.
 */
export default function PreviewBanner() {
  const pathname = usePathname() ?? "/";
  return (
    <>
      <link rel="stylesheet" href="/assets/css/preview.css" precedence="default" />
      <div className="preview-banner" role="status">
        <p>
          <span>You’re previewing unpublished changes.</span>{" "}
          <a href={exitPreviewHref(pathname)}>Exit preview</a>
        </p>
      </div>
    </>
  );
}
