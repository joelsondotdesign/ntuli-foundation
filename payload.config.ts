import path from "path";
import { fileURLToPath } from "url";
import { buildConfig } from "payload";
import sharp from "sharp";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { vercelBlobStorage } from "@payloadcms/storage-vercel-blob";
import { emailAdapter } from "./src/lib/email";
import { missingProductionEnv } from "./src/lib/env";
import { Users } from "./src/collections/Users";
import { Media } from "./src/collections/Media";
import { News } from "./src/collections/News";
import { Events } from "./src/collections/Events";
import { Archive } from "./src/collections/Archive";
import { Team } from "./src/collections/Team";
import { SiteSettings } from "./src/globals/SiteSettings";

const dirname = path.dirname(fileURLToPath(import.meta.url));

// On Vercel, fail the deploy rather than run half-configured. Without the Blob
// token the storage plugin switches itself off and Payload writes uploads to
// the function's disk, which is read-only or wiped between requests — uploads
// would appear to work and then vanish. (Checked on VERCEL, not NODE_ENV, so
// local production builds — npm run smoke — still work with local settings.)
const missingEnv = missingProductionEnv(process.env);
if (missingEnv.length > 0) {
  throw new Error(
    `Missing settings on Vercel: ${missingEnv.join(", ")}. Add them in Project → Settings → Environment Variables, then redeploy.`,
  );
}

export default buildConfig({
  admin: {
    user: "users",
    // Light only (decided 2026-12-02): one palette to design and audit.
    theme: "light",
    meta: {
      titleSuffix: " · Ntuli Foundation",
      icons: [{ url: "/assets/img/favicon.png" }],
    },
    components: {
      providers: ["/src/components/admin/Providers.tsx#default"],
      Nav: "/src/components/admin/nav/Nav.tsx#default",
      beforeLogin: ["/src/components/admin/LoginIntro.tsx#default"],
      views: {
        dashboard: { Component: "/src/components/admin/dashboard/Dashboard.tsx#default" },
      },
      graphics: {
        Logo: "/src/components/admin/Logo.tsx#default",
        Icon: "/src/components/admin/Icon.tsx#default",
      },
    },
  },
  collections: [Users, Media, News, Events, Archive, Team],
  globals: [SiteSettings],
  editor: lexicalEditor(),
  email: emailAdapter(),
  secret: process.env.PAYLOAD_SECRET || "",
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, "src/payload-types.ts"),
  },
  db: postgresAdapter({
    pool: { connectionString: process.env.DATABASE_URL || "" },
    // The database holds the live site, so Payload must never reshape it on
    // its own. Schema changes now go through migrations: after changing a
    // collection or global, run `npx payload migrate:create <name>` in
    // development and commit the files in src/migrations; the Vercel build
    // applies them with `payload migrate` before `next build`.
    push: false,
  }),
  plugins: [
    vercelBlobStorage({
      enabled: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      // Media is public, so images are served straight from the Blob CDN
      // (each file's `url` is its https://<store>.public.blob.vercel-storage.com
      // address) rather than through /api/media/file/…, which runs a function
      // and a database lookup per image. Per the spec, no visitor request
      // touches the database. This changes no columns: the fields come from
      // `alwaysInsertFields` below.
      collections: { media: { disablePayloadAccessControl: true } },
      // Keep the plugin's columns (media.prefix, media._objectkey) in the
      // schema even locally, where Blob is off, so the schema is the same
      // here and on Vercel, where it is on — one set of migrations for both.
      alwaysInsertFields: true,
      token: process.env.BLOB_READ_WRITE_TOKEN,
      // Upload straight from the browser to Blob storage. Through the server,
      // Vercel rejects any request body over 4.5 MB — an ordinary phone
      // photo or PDF — which the Media help text promises the client won't
      // have to think about.
      clientUploads: true,
    }),
  ],
});
