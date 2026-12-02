import path from "path";
import { fileURLToPath } from "url";
import { buildConfig } from "payload";
import sharp from "sharp";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { vercelBlobStorage } from "@payloadcms/storage-vercel-blob";
import { emailAdapter } from "./src/lib/email";
import { Users } from "./src/collections/Users";
import { Media } from "./src/collections/Media";
import { News } from "./src/collections/News";
import { Events } from "./src/collections/Events";
import { Archive } from "./src/collections/Archive";
import { Team } from "./src/collections/Team";
import { SiteSettings } from "./src/globals/SiteSettings";

const dirname = path.dirname(fileURLToPath(import.meta.url));

// On Vercel, uploads must go to Blob storage: without the token the plugin
// switches itself off and Payload writes to the function's disk, which is
// read-only or wiped between requests — uploads would appear to work and then
// vanish. Fail the deploy instead. (Checked on VERCEL, not NODE_ENV, so local
// production builds — npm run smoke — still work with local disk storage.)
if (process.env.VERCEL && !process.env.BLOB_READ_WRITE_TOKEN) {
  throw new Error(
    "BLOB_READ_WRITE_TOKEN is not set. Create a Blob store in the Vercel project (Storage → Blob) and connect it, then redeploy.",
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
  }),
  plugins: [
    vercelBlobStorage({
      enabled: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      collections: { media: true },
      token: process.env.BLOB_READ_WRITE_TOKEN,
      // Upload straight from the browser to Blob storage. Through the server,
      // Vercel rejects any request body over 4.5 MB — an ordinary phone
      // photo or PDF — which the Media help text promises the client won't
      // have to think about.
      clientUploads: true,
    }),
  ],
});
