import crypto from "node:crypto";
import type { Access, CollectionConfig } from "payload";
import {
  INVITE_TTL_MS,
  authEmailHTML,
  authEmailSubject,
  type InviteContext,
} from "../lib/email";

export const isAdmin: Access = ({ req: { user } }) => user?.role === "admin";

export const isAdminOrSelf: Access = ({ req: { user }, id }) => {
  if (!user) return false;
  if (user.role === "admin") return true;
  return user.id === id;
};

export const Users: CollectionConfig = {
  slug: "users",
  auth: {
    tokenExpiration: 60 * 60 * 8,
    maxLoginAttempts: 5,
    lockTime: 10 * 60 * 1000,
    // Both the invitation and the reset go through Payload's forgot-password
    // machinery; the Users afterChange hook flags an invite on req.context.
    forgotPassword: {
      generateEmailHTML: authEmailHTML,
      generateEmailSubject: authEmailSubject,
    },
  },
  admin: {
    useAsTitle: "name",
    defaultColumns: ["name", "email", "role"],
    group: "Settings",
    hidden: ({ user }) => user?.role !== "admin",
  },
  hooks: {
    // "Nobody types a password for somebody else" (spec, Section 3). When a
    // signed-in Admin creates a user, whatever password arrived is replaced
    // with a random one nobody ever sees; the new person chooses their own
    // from the invitation sent below.
    //
    // Gated on req.user so the two flows that legitimately carry a typed
    // password are untouched: /admin/create-first-user (nobody is signed in
    // yet) and Local API seed scripts.
    beforeOperation: [
      ({ args, operation, req }) => {
        if (operation === "create" && req.user) {
          args.data = { ...args.data, password: crypto.randomBytes(32).toString("base64url") };
        }
        return args;
      },
    ],
    afterChange: [
      async ({ doc, operation, req }) => {
        if (operation !== "create" || !req.user) return doc;
        // Runs inside the create's transaction: if the email can't be sent,
        // the whole create rolls back and the Admin sees the error, rather
        // than ending up with an account nobody can get into.
        await req.payload.forgotPassword({
          collection: "users",
          data: { email: doc.email },
          expiration: INVITE_TTL_MS,
          req,
          context: { invite: true, invitedBy: req.user.name } satisfies InviteContext,
        });
        // createLocalReq merged the flag into this shared req.context; clear
        // it so nothing later in the request mistakes itself for an invite.
        delete (req.context as InviteContext).invite;
        return doc;
      },
    ],
  },
  access: {
    read: ({ req: { user } }) => Boolean(user),
    create: isAdmin,
    update: isAdminOrSelf,
    delete: isAdmin,
    admin: ({ req: { user } }) => Boolean(user),
    // Must be set explicitly. If this key is left undefined, Payload's
    // executeAccess falls through to `if (req.user) return true` — i.e. any
    // logged-in user passes — so an editor could POST /api/users/unlock
    // against any account, including an admin's, resetting loginAttempts and
    // lockUntil. That makes the maxLoginAttempts lockout above defeatable at
    // will: five guesses, unlock, repeat. Verified by reproducing it before
    // this line was added.
    unlock: isAdmin,
  },
  fields: [
    {
      // UI only, stores nothing. On the "add a user" form it hides Payload's
      // New Password inputs and explains the invitation instead.
      name: "inviteNotice",
      type: "ui",
      admin: { components: { Field: "/src/components/admin/InviteNotice.tsx#default" } },
    },
    {
      name: "name",
      type: "text",
      required: true,
      admin: { description: "The name shown next to anything this person publishes." },
    },
    {
      name: "role",
      type: "select",
      required: true,
      defaultValue: "editor",
      options: [
        { label: "Editor — can add and edit content", value: "editor" },
        { label: "Admin — can also manage who has access", value: "admin" },
      ],
      // Deliberately only `update`, with no `create`: the collection-level
      // `create: isAdmin` already blocks every non-admin create, so a
      // non-admin never reaches this field on create. If `create` is ever
      // loosened at collection level, this field needs its own
      // `access.create: isAdmin` too, or a new user could be created with
      // role "admin" by whoever gains create rights.
      //
      // Same rule as isAdmin above, expressed inline: Payload's FieldAccess
      // type allows a broader `id` type (string | number) than the
      // collection-level Access type does once generated types pin this
      // project's IDs to `number` (Postgres), so the two types aren't
      // structurally assignable under strict mode even though the runtime
      // check is identical. Reusing `isAdmin` here would fail `tsc --strict`.
      access: { update: ({ req: { user } }) => user?.role === "admin" },
      admin: { description: "Only an Admin can change this." },
    },
  ],
};
