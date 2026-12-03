/**
 * One-off deploy step: copies the files in `media/` to Vercel Blob so the
 * existing Media rows keep working once the Blob storage plugin is on. Run with:
 *
 *   npx payload run scripts/upload-media-to-blob.ts
 *
 * Without BLOB_READ_WRITE_TOKEN it is a DRY RUN: it lists what it would upload,
 * reports any file missing on disk, and exits 0. With the token it uploads,
 * skips anything already in the store, and exits 1 if any file failed or is
 * missing. It only READS the database; it never writes to it.
 *
 * WHERE THE PLUGIN LOOKS (@payloadcms/storage-vercel-blob 3.94.2, our options
 * in payload.config.ts: collections { media: true }, no `prefix`, no
 * `useCompositePrefixes`, `clientUploads: true`, default `access: "public"`):
 *
 *  - A row's `url` is `/api/media/file/<filename>` (the plugin does not set
 *    disablePayloadAccessControl), and each size's url is the same with that
 *    size's own `filename`. Payload's static handler then calls the adapter's
 *    staticHandler -> getFile() (storage-vercel-blob/dist/getFile.js).
 *  - getFile() asks getFilePrefix() (plugin-cloud-storage/dist/utilities/
 *    getFilePrefix.js) for the object's folder: the doc's `prefix` joined with
 *    its `_objectKey` (buildPrefixWithObjectKey.js). Our rows have neither (no
 *    `prefix` option is set, and `_objectKey` is only filled for new uploads),
 *    so the folder is "".
 *  - generateURL() (storage-vercel-blob/dist/generateURL.js) then calls
 *    buildStoragePathData() (plugin-cloud-storage/dist/utilities/
 *    buildStoragePathData.js): with no doc prefix and no collection prefix the
 *    storage path is just sanitizeFilename(filename) — the bare filename, no
 *    folder — and buildBlobUrl() encodeURIComponent()s it onto the base URL.
 *  - The base URL is `https://<storeId>.public.blob.vercel-storage.com`, where
 *    <storeId> is taken from the token (`vercel_blob_rw_<storeId>_<secret>`,
 *    lower-cased) in storage-vercel-blob/dist/index.js. getFile() then does
 *    head(<that URL>) and fetches it.
 *
 * So each of a row's files (the original and every size, see mediaFiles) must
 * sit in the store at pathname === its filename, with no random suffix. That
 * is what this script puts, and it is also how the plugin's own uploads
 * (addRandomSuffix: false, the plugin default) are named.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { BlobNotFoundError, head, put } from "@vercel/blob";
import { getPayload } from "payload";
import config from "../payload.config";
import { mediaFiles } from "../src/lib/mediaFiles";

const MEDIA_DIR = path.resolve("media");
const token = process.env.BLOB_READ_WRITE_TOKEN;

// Everything the Media collection accepts (image/*, application/pdf) and
// writes: sizes and originals are converted to WebP; PDFs are kept as they are.
const CONTENT_TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
};

// Same URL the plugin builds in storage-vercel-blob/dist/index.js + generateURL.js.
function blobUrl(filename: string): string {
  const storeId = token?.match(/^vercel_blob_rw_([a-z\d]+)_[a-z\d]+$/i)?.[1]?.toLowerCase();
  if (!storeId) throw new Error("BLOB_READ_WRITE_TOKEN is not in the form vercel_blob_rw_<store>_<secret>.");
  return `https://${storeId}.public.blob.vercel-storage.com/${encodeURIComponent(filename)}`;
}

async function existsInBlob(filename: string): Promise<boolean> {
  try {
    await head(blobUrl(filename), { token });
    return true;
  } catch (err) {
    if (err instanceof BlobNotFoundError) return false;
    throw err;
  }
}

async function main() {
  const payload = await getPayload({ config });
  const docs = (await payload.find({ collection: "media", limit: 0, pagination: false, depth: 0 })).docs;
  const filenames = [...new Set(docs.flatMap(mediaFiles))];
  console.log(`${docs.length} media rows, ${filenames.length} files.`);

  const onDisk: string[] = [];
  const missing: string[] = [];
  for (const f of filenames) {
    const present = await fs.stat(path.join(MEDIA_DIR, f)).then((s) => s.isFile(), () => false);
    (present ? onDisk : missing).push(f);
  }

  if (!token) {
    console.log("DRY RUN (no BLOB_READ_WRITE_TOKEN): nothing will be uploaded.");
    for (const f of onDisk) console.log(`would upload ${f}`);
    for (const f of missing) console.log(`MISSING on disk: ${f}`);
    console.log(`${onDisk.length} to upload, ${missing.length} missing.`);
    return;
  }

  let uploaded = 0;
  let skipped = 0;
  let failed = missing.length;
  for (const f of missing) console.error(`MISSING on disk: ${f}`);
  for (const f of onDisk) {
    try {
      if (await existsInBlob(f)) {
        console.log(`skipped ${f} (already in Blob)`);
        skipped++;
        continue;
      }
      const contentType = CONTENT_TYPES[path.extname(f).toLowerCase()];
      if (!contentType) throw new Error(`no content type known for "${path.extname(f)}"`);
      const result = await put(f, await fs.readFile(path.join(MEDIA_DIR, f)), {
        access: "public",
        addRandomSuffix: false,
        contentType,
        token,
      });
      if (result.pathname !== f) throw new Error(`stored as "${result.pathname}", expected "${f}"`);
      console.log(`uploaded ${f}`);
      uploaded++;
    } catch (err) {
      console.error(`FAILED ${f}:`, err instanceof Error ? err.message : err);
      failed++;
    }
  }
  console.log(`${uploaded} uploaded, ${skipped} skipped, ${failed} failed or missing.`);
  if (failed > 0) process.exitCode = 1;
}

await main().catch((err) => {
  console.error("Upload failed:", err);
  process.exitCode = 1;
});
process.exit(process.exitCode ?? 0);
