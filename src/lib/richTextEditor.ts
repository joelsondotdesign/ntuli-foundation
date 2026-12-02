import { LinkFeature, lexicalEditor } from "@payloadcms/richtext-lexical";

/**
 * The editor for News articles and Archive descriptions: Payload's defaults
 * (bold, italic, headings, lists, quote, link, upload, …) with two changes,
 * both so the editor offers nothing the site cannot show:
 *
 * - No "Relationship" block. The public pages have no way to render one; it
 *   came out as the words "unknown node".
 * - Links to another page of the site may only point at a News story. Other
 *   collections (Media, Users, …) have no public page to link to. A story
 *   resolves to its article page, or to the address a link-out story points
 *   at (see src/lib/content/richtext.ts).
 */
export const storyEditor = lexicalEditor({
  features: ({ defaultFeatures }) =>
    defaultFeatures
      .filter((f) => f.key !== "relationship")
      .map((f) => (f.key === "link" ? LinkFeature({ enabledCollections: ["news"] }) : f)),
});
