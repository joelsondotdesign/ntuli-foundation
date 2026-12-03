import type { CollectionConfig } from "payload";
import { revalidateHooks } from "../lib/content/revalidate";
import { previewHref } from "../lib/preview";

/**
 * The Our team page: the founders and the team, one entry per person.
 *
 * Added 2026-12-02 (it was out of scope at first; see the spec's Goals). The
 * page's two sections map to `group`; order within each is the list's
 * drag-and-drop order (`orderable`). The page itself is wired up in Phase 3,
 * like the other content types.
 */
export const Team: CollectionConfig = {
  slug: "team",
  labels: { singular: "Team member", plural: "Our team" },
  orderable: true,
  admin: {
    useAsTitle: "name",
    hideAPIURL: true,
    defaultColumns: ["name", "role", "group", "listStatus"],
    description:
      "Everyone on the Our team page, founders included. Drag the rows to change the order they appear in.",
    group: "Content",
    preview: () => previewHref("/our-team"),
  },
  versions: { drafts: true },
  hooks: {
    afterChange: revalidateHooks("team").afterChange,
    afterDelete: revalidateHooks("team").afterDelete,
  },
  access: {
    read: ({ req: { user } }) => Boolean(user) || { _status: { equals: "published" } },
    create: ({ req: { user } }) => Boolean(user),
    update: ({ req: { user } }) => Boolean(user),
    delete: ({ req: { user } }) => Boolean(user),
  },
  fields: [
    { name: "name", type: "text", required: true },
    {
      name: "role",
      type: "text",
      required: true,
      admin: { description: "Shown under the name, e.g. “Executive Director”." },
    },
    {
      name: "bio",
      type: "textarea",
      required: true,
      // The longest bio on the page today is ~350 characters (a founder's).
      // A cap keeps one long bio from making its card tower over the others.
      maxLength: 400,
      admin: { description: "Two or three sentences — up to 400 characters, so the cards stay even." },
    },
    {
      name: "group",
      type: "radio",
      required: true,
      defaultValue: "team",
      options: [
        { label: "The founders", value: "founders" },
        { label: "The team", value: "team" },
      ],
      admin: { position: "sidebar", description: "Which section of the page they appear in." },
    },
    {
      name: "photo",
      type: "upload",
      relationTo: "media",
      required: true,
      filterOptions: { mimeType: { contains: "image" } },
      admin: {
        position: "sidebar",
        // main.css crops every portrait to 1035 / 739.
        description:
          "Shown in a wide frame (about 7 by 5), so landscape photos work best. To keep a face in frame: open the image, choose “Edit Image”, and drag the focal point onto the face.",
      },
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
