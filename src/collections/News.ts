import type { CollectionConfig } from "payload";
import { checkWebAddress } from "../lib/urls";
import { revalidateHooks } from "../lib/content/revalidate";
import { previewHref, newsPreviewPath } from "../lib/preview";
import { storyEditor } from "../lib/richTextEditor";

/**
 * Turns a title into a URL slug. Returns null — never "" — when the title
 * contains nothing this can use.
 *
 * Returning null rather than undefined is load-bearing. Payload's field hook
 * runner assigns the result only when it is not undefined:
 *
 *     if (hookedValue !== undefined) { siblingData[field.name] = hookedValue }
 *     — payload/dist/fields/hooks/beforeValidate/promise.js
 *
 * so returning undefined would leave the incoming "" in place, which is the
 * exact value we are trying to avoid storing. null IS assigned, and stores as
 * SQL NULL. Postgres permits many NULLs in a unique index but only one '', so
 * this is what stops a second title-with-no-Latin-characters colliding.
 *
 * This matters here specifically: the foundation's subject matter is isiZulu
 * and pan-African, so a title in a script NFD cannot decompose to ASCII
 * (Ge'ez, N'Ko, Arabic, Tifinagh) is ordinary input, not an edge case.
 */
const slugify = (source: string): string | null => {
  const slug = source
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || null;
};

export const News: CollectionConfig = {
  slug: "news",
  labels: { singular: "News item", plural: "News" },
  admin: {
    useAsTitle: "title",
    hideAPIURL: true,
    defaultColumns: ["title", "date", "category", "listStatus"],
    description: "Books, exhibitions, opinions and announcements. The newest published item is featured on the News page, and the newest three appear on the home page.",
    group: "Content",
    // Opens the real page with this item’s latest changes, published or not: an
    // article on its own page, a link-out story on the News page.
    preview: (doc) => previewHref(newsPreviewPath(doc)),
  },
  versions: { drafts: true },
  hooks: {
    afterChange: revalidateHooks("news").afterChange,
    afterDelete: revalidateHooks("news").afterDelete,
    /*
     * Clear whichever side of the link/article choice does not apply, so a
     * document can never carry both a linkUrl and a slug/body at once.
     *
     * This is a data-shape guarantee for the Phase 3 renderer, not tidiness.
     * Without it the schema invites presence-based branching:
     *
     *     item.linkUrl ? <a href={item.linkUrl}> : <Link href={`/news/${item.slug}`}>
     *
     * which is the natural way to write it and is wrong, because both fields
     * can be populated on the same document after the author changes their
     * mind. Measured before this hook existed: switching a story from link to
     * article left linkUrl set to a previously REJECTED value ("not-a-url"),
     * which a presence check would have emitted as a live href. The reverse
     * left a stale slug still occupying the unique index, plus an orphaned body.
     *
     * The `?? originalDoc?.storyType` fallback below is DEFENSIVE, not
     * load-bearing — an earlier version of this comment claimed a partial
     * PATCH would otherwise skip both branches, and that was wrong. Payload's
     * field-level beforeValidate traversal already backfills any field the
     * request omitted from originalDoc into `data` before this hook runs (see
     * payload/dist/fields/hooks/beforeValidate/promise.js, getFallbackValue →
     * cloneDataFromOriginalDoc), so `data.storyType` is already populated.
     * Verified by A/B test against a build without the fallback.
     *
     * The real bug this hook fixes is the absence of any clearing logic at
     * all, not a missing fallback. Keeping it is harmless here because
     * storyType is a required radio that is never explicitly nulled — but note
     * that `??` cannot distinguish "omitted" from "explicitly set to null", so
     * this pattern must NOT be copied onto a field an editor can clear (an
     * upload, say). Doing exactly that to Archive's `image` resurrected a
     * just-removed image and suppressed its automatic thumbnail; see the
     * comment on Archive's beforeChange hook.
     */
    beforeChange: [
      ({ data, originalDoc }) => {
        const storyType = data?.storyType ?? originalDoc?.storyType;
        if (storyType === "link") {
          data.slug = null;
          data.body = null;
        } else if (storyType === "article") {
          data.linkUrl = null;
        }
        return data;
      },
    ],
  },
  access: {
    read: ({ req: { user } }) => Boolean(user) || { _status: { equals: "published" } },
    create: ({ req: { user } }) => Boolean(user),
    update: ({ req: { user } }) => Boolean(user),
    delete: ({ req: { user } }) => Boolean(user),
  },
  fields: [
    { name: "title", type: "text", required: true },
    {
      // Sidebar: the card exactly as it will appear in "From the threshold".
      name: "homePreview",
      type: "ui",
      admin: { position: "sidebar", components: { Field: "/src/components/admin/NewsPreview.tsx#default" } },
    },
    {
      name: "date",
      type: "date",
      required: true,
      admin: {
        position: "sidebar",
        description: "Orders the list. Shown on the card.",
        date: { pickerAppearance: "dayOnly", displayFormat: "d MMMM yyyy" },
      },
    },
    {
      name: "category",
      type: "select",
      required: true,
      options: [
        { label: "Book", value: "book" },
        { label: "Exhibition", value: "exhibition" },
        { label: "Opinion", value: "opinion" },
        { label: "Interview", value: "interview" },
        { label: "Announcement", value: "announcement" },
      ],
      admin: { position: "sidebar", description: "The small label on the card." },
    },
    {
      name: "image",
      type: "upload",
      relationTo: "media",
      required: true,
      admin: { position: "sidebar", description: "Landscape images work best." },
    },
    {
      name: "summary",
      type: "textarea",
      required: true,
      maxLength: 300,
      admin: { description: "One or two sentences. Shown on the featured card and used as the page description in search results." },
    },
    {
      name: "storyType",
      type: "radio",
      required: true,
      defaultValue: "link",
      options: [
        { label: "A link to an article elsewhere", value: "link" },
        { label: "An article on this site", value: "article" },
      ],
      label: "This story is…",
      admin: { components: { Field: "/src/components/admin/StoryTypeField.tsx#default" } },
    },
    {
      name: "linkUrl",
      type: "text",
      label: "Web address of the article",
      // Deliberate and inert: `required` does not fire while the field is
      // hidden by the condition below, so the custom validate is what actually
      // enforces this. Kept only for the asterisk it puts next to the label.
      required: true,
      admin: {
        condition: (_, siblingData) => siblingData?.storyType === "link",
        description: "Paste the full web address of the article, including https://",
      },
      validate: (value: string | null | undefined, { siblingData }: { siblingData: Record<string, unknown> }) => {
        if (siblingData?.storyType !== "link") return true;
        if (!value?.trim()) return "Add the web address of the article you are linking to.";
        return checkWebAddress(value);
      },
    },
    {
      name: "linkLabel",
      type: "text",
      label: "Button label",
      admin: {
        description: "The words on the featured story's button, e.g. View the book. Leave blank for “Read the story” (or “Read the article”).",
      },
    },
    {
      name: "slug",
      type: "text",
      label: "Page address",
      unique: true,
      index: true,
      admin: {
        condition: (_, siblingData) => siblingData?.storyType === "article",
        description: "The address this article will live at, e.g. palestine-in-my-heart. Filled in from the title if you leave it blank.",
      },
      hooks: {
        beforeValidate: [
          ({ value, siblingData }) => {
            if ((siblingData as { storyType?: string })?.storyType !== "article") return value;
            const source = value || (siblingData as { title?: string })?.title || "";
            return slugify(source.toString());
          },
        ],
      },
      /*
       * The slug hook above can legitimately produce nothing — a title that is
       * punctuation-only, or written in a script with no Latin characters, has
       * no automatic address. That stores as NULL rather than "", so it no
       * longer collides on the unique index; but the article still has no
       * address, which the author needs to know about before it goes live.
       *
       * Drafts skip field validation in Payload, so this does not block saving
       * work in progress — it fires on publish, which is the right moment.
       */
      validate: (value: string | null | undefined, { siblingData }: { siblingData: Record<string, unknown> }) => {
        if (siblingData?.storyType !== "article") return true;
        if (!value) {
          return "Please add a web address for this article — the title does not produce one automatically.";
        }
        return true;
      },
    },
    {
      name: "body",
      type: "richText",
      label: "Article",
      editor: storyEditor,
      admin: {
        condition: (_, siblingData) => siblingData?.storyType === "article",
        description: "The article itself.",
      },
    },
    {
      name: "alsoInArchive",
      type: "checkbox",
      label: "Also list in the Archive",
      defaultValue: false,
      admin: {
        position: "sidebar",
        description: "One story, shown in both places. For writing that belongs in the permanent record, not press mentions.",
      },
    },
    {
      name: "creditLine",
      type: "text",
      label: "Archive credit line",
      admin: {
        position: "sidebar",
        condition: (_, siblingData) => Boolean(siblingData?.alsoInArchive),
        description: "The small line under the title in the Archive, e.g. 2026 · Poetry collection · Botsotso. Leave blank to use the year and category.",
      },
    },
    {
      type: "collapsible",
      label: "Search and sharing",
      admin: {
        position: "sidebar",
        initCollapsed: true,
        condition: (_, siblingData) => siblingData?.storyType === "article",
        description: "Optional. Changes how this article looks in Google results and when shared on social media or WhatsApp.",
      },
      fields: [
        {
          name: "seo",
          type: "group",
          label: false,
          admin: { hideGutter: true },
          fields: [
            {
              name: "title",
              type: "text",
              label: "Title",
              maxLength: 60,
              admin: { description: "What Google and social shares show as the title. Leave blank to use the headline." },
            },
            {
              name: "description",
              type: "textarea",
              label: "Description",
              maxLength: 160,
              admin: { description: "Leave blank to use the summary." },
            },
            {
              name: "image",
              type: "upload",
              relationTo: "media",
              label: "Image",
              filterOptions: { mimeType: { contains: "image/" } },
              admin: { description: "Leave blank to use the story image." },
            },
          ],
        },
      ],
    },
    {
      // List column only: "On the site" / "Draft" badges. Stores nothing.
      name: "listStatus",
      type: "ui",
      label: "Status",
      admin: { components: { Cell: "/src/components/admin/StatusCell.tsx#default" } },
    },
  ],
};
