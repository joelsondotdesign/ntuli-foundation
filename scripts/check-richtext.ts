/**
 * Pre-launch check: finds rich text the site cannot render. Run with:
 *
 *   npx payload run scripts/check-richtext.ts
 *
 * Scans News `body` and Archive `description`, in the documents and in every
 * saved version (_news_v, _archive_v), and prints each node type that has no
 * converter, with the collection, document or version id and title. Exits 1
 * if there are any, otherwise 0. READ-ONLY: it never writes to the database.
 *
 * SUPPORTED NODE TYPES are not a hand-kept list. The site renders this text
 * with Payload's default converters plus our `link`/`autolink` (and an
 * `unknown` backstop that renders nothing) — see src/lib/content/queries.ts
 * (HTML, Archive overlay) and src/app/(site)/news/[slug]/page.tsx (JSX,
 * article page). Both are `{ ...defaultConverters, link, autolink, unknown }`,
 * so the node types they handle are the keys of the installed
 * `defaultHTMLConverters` and `defaultJSXConverters`; a type counts as
 * supported only if BOTH have it. If a converter is added to either page, add
 * it to `custom` below as well. `root` is the document wrapper, not content.
 */
import { getPayload } from "payload";
import { defaultHTMLConverters } from "@payloadcms/richtext-lexical/html";
import { defaultJSXConverters } from "@payloadcms/richtext-lexical/react";
import config from "../payload.config";

const custom: string[] = []; // converters the pages add beyond the defaults, other than link/autolink (already in both)
const supported = new Set(
  [...Object.keys(defaultHTMLConverters)].filter((type) => type in defaultJSXConverters).concat(custom, "root"),
);

/** Node types in a Lexical tree that are not supported (with repeats). */
function unsupportedTypes(node: unknown, found: string[] = []): string[] {
  if (!node || typeof node !== "object") return found;
  const n = node as { type?: unknown; children?: unknown; root?: unknown };
  if (n.root) return unsupportedTypes(n.root, found);
  if (typeof n.type === "string" && !supported.has(n.type)) found.push(n.type);
  if (Array.isArray(n.children)) for (const child of n.children) unsupportedTypes(child, found);
  return found;
}

type Row = { id: number | string; title?: string | null; body?: unknown; description?: unknown };

async function main() {
  const payload = await getPayload({ config });
  console.log(`Supported node types: ${[...supported].sort().join(", ")}`);
  const offenders: string[] = [];
  let scanned = 0;

  const check = (label: string, field: "body" | "description", row: Row) => {
    scanned++;
    const types = [...new Set(unsupportedTypes(row[field]))];
    for (const type of types) offenders.push(`${label} "${row.title ?? "(untitled)"}" ${field}: node type "${type}"`);
  };

  const targets = [
    { collection: "news", field: "body" },
    { collection: "archive", field: "description" },
  ] as const;
  for (const { collection, field } of targets) {
    const docs = await payload.find({ collection, limit: 0, pagination: false, depth: 0, draft: false, overrideAccess: true });
    for (const d of docs.docs) check(`${collection} #${d.id}`, field, d as Row);
    const versions = await payload.findVersions({ collection, limit: 0, pagination: false, depth: 0, overrideAccess: true });
    for (const v of versions.docs) {
      const doc = v.version as Row;
      check(`${collection} #${v.parent} version ${v.id}`, field, doc);
    }
  }

  console.log(`Scanned ${scanned} documents and versions.`);
  if (offenders.length === 0) {
    console.log("OK: every news body and archive description uses only supported node types.");
    return;
  }
  console.error(`${offenders.length} problem(s):`);
  for (const o of offenders) console.error(`  ${o}`);
  process.exitCode = 1;
}

await main().catch((err) => {
  console.error("Check failed:", err);
  process.exitCode = 1;
});
process.exit(process.exitCode ?? 0);
