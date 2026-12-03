# Phase 4 — Launch Preparation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Everything the site needs to go live that doesn't require the Vercel account — SEO (sitemap, robots, structured data, per-article overrides), draft preview, the admin's carried-over fixes, production-safe database migrations on the current database, and a ready-to-run deploy kit — so that once the account exists, deploying is a checklist, not a project.

**Architecture:** No change to the rendering model: public pages stay statically generated, read through `src/lib/content/queries.ts`, and revalidate on publish. Draft preview uses Next's `draftMode()` behind a Payload-authenticated route, so only signed-in editors ever see drafts. The current database is promoted to production by baselining Payload migrations (one initial migration, proven equivalent to the live schema on a throwaway Postgres) and switching schema `push` off for good.

**Tech Stack:** Next.js 16.4 (`draftMode`, metadata routes `sitemap.ts`/`robots.ts`) · Payload 3.94.2 (`admin.preview`, `migrate:create`, `migrate`) · `@vercel/blob` (via the storage plugin) · node:test · embedded-postgres for rehearsals

**Spec:** `docs/superpowers/specs/2026-07-29-cms-design.md` (sections: SEO, Error handling, Cutover, Operational requirements) · carry-overs from `docs/superpowers/plans/2026-12-02-phase-3-wire-pages-to-cms.md` ("Carried over…")

**Decisions (product owner, 2026-12-02):** production = **the current database, promoted** (not a fresh one); **no Vercel account yet** — deploy steps are prepared and documented, not executed.

## Global Constraints

- Next stays `>=16.4.5 <17.0.0`; every `payload`/`@payloadcms/*` package stays at exactly `3.94.2`.
- `public/assets/css/main.css` must not change. Existing pages' markup stays identical except where a task says otherwise (and then the fingerprint is re-baselined with a raw-diff-backed reason).
- All public routes stay statically generated (`○`, ISR allowed). Draft mode must not change that for normal visitors.
- Public reads only through `src/lib/content/queries.ts`; outside draft mode always `overrideAccess: false`, no user. **Drafts are visible only to a signed-in editor in draft mode.**
- Site origin `https://www.ntulifoundation.org`; `en-ZA`; British/South African spelling; admin copy written for a non-technical client.
- **The development database is the production database until the product owner creates a Neon development branch** (Task 8). No task may write content to it except its own temporary test items, which it deletes. Rehearsals that need an empty database use a throwaway embedded Postgres in `/tmp` (as in Phase 2).
- Secrets live in `.env.local` and (later) Vercel; never printed, committed or pasted.
- WCAG 2.2 AA for anything new, public or admin.

## Review Focus

1. **A visitor must never see a draft** — not through a guessed `/preview` URL, a stale draft-mode cookie after the editor signs out, or a shared link. → Task 5, Steps 2–3.
2. **`payload migrate` on Vercel must not stop to ask a question** (it prompts and exits when the dev-push marker is present) and must not try to re-create existing tables. → Task 8, Steps 3–5.
3. **A preview deployment must never be indexed by Google**, and production's `robots.txt` must point at the real sitemap. → Task 3, Step 1 tests.
4. **The sitemap must list only published, real pages** — no drafts, no link-out stories (they live elsewhere), no `/admin`. → Task 3, Step 1 tests.
5. **A published story with unsaved draft changes must read as live** in the admin lists and dashboard, not "Draft". → Task 6, Step 1 tests.

---

## File Structure

| File | Responsibility |
|---|---|
| `src/lib/env.ts` (+ test) | Pure check of required production environment variables |
| `vercel.json` | Frankfurt region; build command that runs migrations first |
| `src/collections/News.ts` | + "Search and sharing" fields for articles |
| `src/lib/content/seo.ts` (+ test) | Pure builders: sitemap entries, robots rules, JSON-LD objects, article metadata |
| `src/app/(site)/sitemap.ts`, `src/app/(site)/robots.ts` | Next metadata routes |
| `src/app/(site)/preview/route.ts`, `src/app/(site)/preview/exit/route.ts` | Enter/leave draft mode, Payload-authenticated |
| `src/components/PreviewBanner.tsx`, `public/assets/css/preview.css` | The visible "you are previewing" bar |
| `src/lib/publishState.ts` (+ test) | Live / draft / live-with-unpublished-changes for admin badges |
| `scripts/upload-media-to-blob.ts`, `scripts/check-richtext.ts` | Deploy-time scripts (dry-run capable) |
| `src/migrations/*` | The baseline migration |
| `docs/deploy.md` | The deploy and cutover runbook |

---

### Task 1: Production safety checks and Vercel build settings

**Files:** Create `src/lib/env.ts`, `src/lib/env.test.mjs`, `vercel.json` · Modify `payload.config.ts`, `package.json`

**Interfaces:**
- Produces: `missingProductionEnv(env: Record<string, string | undefined>): string[]` — names of required-but-missing variables; `[]` when nothing is required.

- [ ] **Step 1: Failing tests** (`src/lib/env.test.mjs`)

```js
assert.deepEqual(missingProductionEnv({}), []); // not on Vercel → nothing required
const vercelProd = { VERCEL: "1", VERCEL_ENV: "production" };
assert.deepEqual(missingProductionEnv(vercelProd).sort(), ["BLOB_READ_WRITE_TOKEN", "DATABASE_URL", "PAYLOAD_SECRET", "SITE_URL", "SMTP_HOST"].sort());
assert.deepEqual(missingProductionEnv({ VERCEL: "1", VERCEL_ENV: "preview" }).sort(), ["BLOB_READ_WRITE_TOKEN", "DATABASE_URL", "PAYLOAD_SECRET"].sort()); // previews: no SITE_URL (VERCEL_URL is used), SMTP optional
assert.deepEqual(missingProductionEnv({ ...vercelProd, PAYLOAD_SECRET: "short" }).includes("PAYLOAD_SECRET"), true); // < 32 chars counts as missing
assert.deepEqual(missingProductionEnv({ ...vercelProd, DATABASE_URL: "postgres://x", PAYLOAD_SECRET: "x".repeat(32), BLOB_READ_WRITE_TOKEN: "t", SITE_URL: "https://x.vercel.app", SMTP_HOST: "mail.x" }), []);
```

- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement `env.ts`; in `payload.config.ts` replace the standalone Blob check with one `missingProductionEnv(process.env)` check that throws `"Missing settings on Vercel: <names>. Add them in Project → Settings → Environment Variables, then redeploy."`. Remove the now-duplicate Blob throw. The invite hook's SMTP check stays (it covers runtime on previews).
- [ ] **Step 4:** `vercel.json`: `{ "regions": ["fra1"], "buildCommand": "npm run vercel-build" }`; `package.json` script `"vercel-build": "payload migrate && next build"` (local `build` unchanged). Comment the region choice in `docs/deploy.md` (Task 9): Frankfurt sits next to the Neon database.
- [ ] **Step 5:** `npm test`, `npm run typecheck`, `npm run build` → pass. **Commit** — `Check production settings at start-up; build on Vercel in Frankfurt with migrations first`

---

### Task 2: Per-article "Search and sharing" overrides

**Files:** Modify `src/collections/News.ts`, `src/app/(site)/news/[slug]/page.tsx` · Create `src/lib/content/seo.ts`, `src/lib/content/seo.test.mjs`

**Interfaces:**
- Produces on `News` (shown only when `storyType === "article"`, in a collapsible "Search and sharing" group in the sidebar): `seo.title` (text, ≤ 60, description "What Google and social shares show as the title. Leave blank to use the headline."), `seo.description` (textarea, ≤ 160, "Leave blank to use the summary."), `seo.image` (upload → media, images only, "Leave blank to use the story image.").
- Produces in `seo.ts`: `articleMeta(doc: News): { title: string; description: string; image: Media | null }` — overrides when not blank, else headline / summary / story image. Title never gets the " | Ntuli Foundation" suffix twice.

- [ ] **Step 1: Failing tests** — `articleMeta` with all overrides blank → headline + `" | Ntuli Foundation"`, summary, story image; with whitespace-only overrides → same as blank; with each override set → that value; an override title already ending in "| Ntuli Foundation" is not suffixed again.
- [ ] **Step 2–3:** implement; the article page's `generateMetadata` uses `articleMeta`. Run `npm run generate:types`, `npm run generate:importmap`.
- [ ] **Step 4:** `npm test`, `typecheck`, `check:generated`, `build` → pass. Development uses schema push until Task 8, so the new columns appear on the next dev start. **Commit** — `Let editors set an article's search and sharing title, description and image`

---

### Task 3: sitemap.xml and robots.txt

**Files:** Create `src/app/(site)/sitemap.ts`, `src/app/(site)/robots.ts` · Modify `src/lib/content/seo.ts` (+ test), `src/lib/content/queries.ts`, `src/lib/content/revalidate.ts` (+ test), `scripts/smoke.mjs`

Read `node_modules/next/dist/docs/01-app/` on metadata routes first (AGENTS.md) — confirm a metadata route inside the `(site)` group serves at `/sitemap.xml` and `/robots.txt`.

**Interfaces:**
- `sitemapEntries(origin: string, articles: Array<{ slug: string; updatedAt: string }>): Array<{ url: string; lastModified?: string }>` — the six pages (`/`, `/what-we-do`, `/our-team`, `/studio`, `/news`, `/archive`) then `/news/<slug>` per published article.
- `robotsRules(vercelEnv: string | undefined, origin: string): { rules: { userAgent: string; allow?: string; disallow?: string | string[] }; sitemap?: string }` — production (or not on Vercel): allow `/`, disallow `["/admin", "/api", "/preview"]`, sitemap `<origin>/sitemap.xml`; any other `VERCEL_ENV`: disallow `/`, no sitemap.
- `queries.ts`: `getArticlesForSitemap(): Promise<Array<{ slug: string; updatedAt: string }>>` (published `storyType = "article"` only).

- [ ] **Step 1: Failing tests** (Review Focus 3 and 4)

```js
const o = "https://www.ntulifoundation.org";
assert.deepEqual(sitemapEntries(o, []).map((e) => e.url), [`${o}/`, `${o}/what-we-do`, `${o}/our-team`, `${o}/studio`, `${o}/news`, `${o}/archive`]);
assert.equal(sitemapEntries(o, [{ slug: "a", updatedAt: "2026-12-01T10:00:00.000Z" }]).at(-1).url, `${o}/news/a`);
assert.equal(robotsRules("preview", o).rules.disallow, "/");
assert.equal(robotsRules("preview", o).sitemap, undefined);
assert.deepEqual(robotsRules("production", o), { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/preview"] }, sitemap: `${o}/sitemap.xml` });
assert.deepEqual(robotsRules(undefined, o).sitemap, `${o}/sitemap.xml`);
```

And in `revalidate.test.mjs`: `pathsFor("news", …)` now also includes `"/sitemap.xml"`.
- [ ] **Step 2–3:** implement; both routes use `SITE.origin` and `process.env.VERCEL_ENV`; add `/sitemap.xml` to news revalidation.
- [ ] **Step 4:** `scripts/smoke.mjs` checks `/sitemap.xml` (200, XML, contains `<loc>https://www.ntulifoundation.org/news</loc>`) and `/robots.txt` (contains `Sitemap: https://www.ntulifoundation.org/sitemap.xml` and `Disallow: /admin`).
- [ ] **Step 5:** `npm test`, `typecheck`, `npm run smoke` → pass. **Commit** — `Publish a sitemap of the site's real pages, and a robots.txt that keeps previews out of Google`

---

### Task 4: Structured data — `sameAs`, events, articles

**Files:** Modify `src/lib/content/seo.ts` (+ test), `src/app/(site)/page.tsx`, `src/app/(site)/news/[slug]/page.tsx`

**Interfaces:**
- `sameAsUrls(s: Partial<SiteSetting>): string[]` — the `visibleSocials` hrefs (blank-means-absent already handled there).
- `eventJsonLd(e: Event, origin: string): object` — `@type: "Event"`, `name`, `startDate` (ISO), `eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode"`, `eventStatus: "https://schema.org/EventScheduled"`, `location: { @type: "Place", name: location, address: { @type: "PostalAddress", addressLocality: "Johannesburg", addressCountry: "ZA" } }`, `organizer: { @id: "<origin>/#organisation" }`, plus `url` only when the action is a `button` with an `https:` URL.
- `articleJsonLd(doc: News, origin: string): object` — `@type: "NewsArticle"`, `headline`, `datePublished` (= `date`), `dateModified` (= `updatedAt`), `image` (absolute URL of the share image when present), `author` and `publisher` `{ @id: "<origin>/#organisation" }`, `mainEntityOfPage: "<origin>/news/<slug>"`.

- [ ] **Step 1: Failing tests** — `sameAsUrls` with x + blank instagram → `["https://x.com/ntulifdn"]`; `eventJsonLd` for a `label` action has no `url`, for a `mailto:` button has no `url`, for an `https:` button has it; `articleJsonLd` image is absolute (`https://www.ntulifoundation.org/api/media/file/x.webp` from a relative media URL) and omitted when there's no image.
- [ ] **Step 2–3:** implement. Home: the NGO node's `sameAs: []` becomes `sameAsUrls(settings)` (the `⚠ sameAs` comment goes); when the events section is shown, add one `<script type="application/ld+json">` with the events as an array. Article page: one NewsArticle script. JSON-LD is serialised with `JSON.stringify` and `<` escaped as `<` to keep a stored `</script>` from breaking out.
- [ ] **Step 4:** `npm test`, `typecheck`, `build`, `smoke` → pass. Parse every JSON-LD block on `/` and an article page with `JSON.parse` (no syntax errors). **Commit** — `Add structured data: the Foundation's social profiles, events and articles`

---

### Task 5: Draft preview

**Files:** Create `src/app/(site)/preview/route.ts`, `src/app/(site)/preview/exit/route.ts`, `src/components/PreviewBanner.tsx`, `public/assets/css/preview.css` · Modify `src/lib/content/queries.ts`, `src/components/SiteChrome.tsx`, `src/collections/{News,Events,Archive,Team}.ts`

Read `node_modules/next/dist/docs/01-app/02-guides/draft-mode.md` first.

**Interfaces:**
- `GET /preview?path=/news/x` — authenticates with `payload.auth({ headers: request.headers })`; signed in → `(await draftMode()).enable()` and redirect to `path`; not signed in → redirect to `/admin/login`. `path` must start with a single `/` (reject `//`, `\`, schemes) or it becomes `/`.
- `GET /preview/exit?path=…` — `disable()` and redirect (same path rules).
- `queries.ts`: every getter reads `(await draftMode()).isEnabled`; when enabled it queries with `draft: true` and `overrideAccess: true`; otherwise exactly as today.
- Collections' `admin.preview`: News → article `/preview?path=/news/<slug>`, link-out `/preview?path=/news`; Events → `/`; Archive → `/archive`; Team → `/our-team`.
- `PreviewBanner`: rendered by `SiteChrome` only when draft mode is on — a fixed bar "You're previewing unpublished changes. Exit preview" (Exit → `/preview/exit?path=<current>`), `role="status"`, ≥ 4.5:1 text, ≥ 24px targets, works in both themes; styles in `preview.css`, linked only while previewing.

- [ ] **Step 1:** implement.
- [ ] **Step 2: Verify (Review Focus 1)** on `next build && next start`: logged out, `/preview?path=/news` → redirected to `/admin/login`, no draft cookie set; a draft-only story is absent from `/news` for a visitor; signed in as an Editor, the admin's Preview button opens the page with the draft visible and the banner shown; `/preview?path=//evil.example` lands on `/`; Exit removes the draft content. The build output still shows the public routes `○`.
- [ ] **Step 3:** after Exit, and in a fresh browser context, the draft is not visible. Delete all test content.
- [ ] **Step 4:** `npm test`, `typecheck`, `check:generated`, `smoke` → pass; axe on a previewed page (banner) → no violations. **Commit** — `Let editors preview unpublished changes on the real pages`

---

### Task 6: Admin carry-overs — live-with-changes badges, Instagram profile links

**Files:** Create `src/lib/publishState.ts` (+ test) · Modify `src/components/admin/StatusCell.tsx`, `src/components/admin/dashboard/Dashboard.tsx`, `src/lib/instagram.ts`, `src/lib/instagram.test.mjs`

**Interfaces:**
- `publishState(latestStatus: "draft" | "published" | null | undefined, hasPublishedVersion: boolean): "live" | "draft" | "changes"`.
- `StatusCell` becomes a server cell: for a `draft` row it checks the main (published) document (`payload.findByID({ draft: false, depth: 0 })`) and renders `On the site` / `Draft` / `On the site · unpublished changes` (the last in the `live` badge style, with the extra words so colour isn't the only signal). The dashboard's news, events and archive lists use the same helper (replacing its top-three-only logic).
- `parseInstagram`: only accepts `/reel/<id>`, `/reels/<id>`, `/p/<id>`, `/tv/<id>`; a profile URL returns null with the Archive field message "That's an Instagram profile, not a post. Open the reel or post and copy its address."

- [ ] **Step 1: Failing tests** — `publishState("draft", true) === "changes"`, `("draft", false) === "draft"`, `("published", true) === "live"`; Instagram: the existing "a profile URL is accepted" test is replaced by "a profile URL is rejected", plus `/p/` and `/tv/` accepted.
- [ ] **Step 2–3:** implement.
- [ ] **Step 4:** verify in the admin: publish a test story, save a draft change, see "On the site · unpublished changes" in the list and on the dashboard; delete it. Axe on the News list → no violations. `npm test`, `typecheck`, `check:generated` → pass. **Commit** — `Show "unpublished changes" on live items; accept only Instagram posts and reels`

---

### Task 7: Deploy scripts — media upload to Blob, rich-text check

**Files:** Create `scripts/upload-media-to-blob.ts`, `scripts/check-richtext.ts`, `src/lib/mediaFiles.ts` (+ test)

**Interfaces:**
- `mediaFiles(doc: Media): string[]` — the original `filename` plus every generated size's `filename`, de-duplicated.
- `upload-media-to-blob.ts` (`npx payload run …`): for every Media document, uploads each file from `media/` to Vercel Blob at pathname = filename (no prefix, `addRandomSuffix: false`, public, correct content type) — matching how `@payloadcms/storage-vercel-blob` resolves rows without `_objectKey`. Without `BLOB_READ_WRITE_TOKEN` it is a **dry run**: lists what it would upload and any file missing on disk, exits 0. With the token it uploads, skips files already present, and exits non-zero on any failure. It never writes to the database.
- `check-richtext.ts`: scans every News `body` and Archive `description` (documents and versions) for node types the site can't render (anything not in the converters' set — notably `relationship`); prints offenders and exits 1, else exits 0.

- [ ] **Step 1: Failing test** — `mediaFiles({ filename: "a.webp", sizes: { thumb: { filename: "a-640x452.webp" }, card: { filename: null } } })` → `["a.webp", "a-640x452.webp"]`.
- [ ] **Step 2–3:** implement. Before writing the Blob path logic, read the installed plugin's URL generation (`node_modules/@payloadcms/storage-vercel-blob/dist`) and state in a comment how a row's URL maps to a Blob pathname.
- [ ] **Step 4:** run both scripts against the current database (no token): the upload dry run lists 16 files, none missing; the rich-text check exits 0. **Commit** — `Add the deploy scripts: upload media to Blob, check rich text before launch`

---

### Task 8: Promote the current database — baseline migrations, switch off push

**Files:** Create `src/migrations/` (generated) · Modify `payload.config.ts`

This task writes to the production database (two rows in `payload_migrations`). Do it only after every schema change in this plan (Tasks 1–7) is committed.

- [ ] **Step 1:** `npx payload migrate:create baseline` → `src/migrations/<timestamp>_baseline.ts` + its JSON snapshot + `index.ts`. Commit nothing yet.
- [ ] **Step 2: Prove equivalence on a throwaway Postgres.** Start embedded-postgres in `/tmp` (as in the Phase 2 rehearsal), run `DATABASE_URL=<scratch> npx payload migrate`, then dump both schemas — tables, columns (type, nullability, default), indexes, constraints, enums — with the same `information_schema`/`pg_catalog` queries against the scratch database and the current one (read-only on the current one), and diff them. **Expected: identical.** Any difference → stop and report; do not baseline.
- [ ] **Step 3:** In `payload.config.ts` set `postgresAdapter({ push: false, … })` with a comment: schema changes now go through `payload migrate:create` (development) and `payload migrate` (the Vercel build). Commit the migration files and this change — `Baseline database migrations and stop pushing schema changes`.
- [ ] **Step 4: Baseline the current database** with a one-off `.context/tmp/` script: insert `{ name: "<timestamp>_baseline", batch: 1 }` into `payload_migrations` and delete the `batch = -1` ("dev") row. Print the table before and after.
- [ ] **Step 5 (Review Focus 2):** `npx payload migrate:status` → the baseline shows as run, nothing pending; `npx payload migrate` exits 0 without prompting and changes nothing.
- [ ] **Step 6: Rehearse the bootstrap on the scratch database** (migrations, not push): create the first account via `/admin/create-first-user` (Admin, own password), invite an Editor (dev console email), reset a password. Then stop and delete the scratch database.

---

### Task 9: The deploy and cutover runbook

**Files:** Create `docs/deploy.md`

A checklist the product owner can follow without a developer present, in this order — each step with where to click and what to check:

1. **Neon:** create a branch `development` from `main` and put its pooled connection string in `.env.local` (the product owner does this; never paste it in chat) — from then on, local work no longer touches the live content. `main` is production.
2. **Vercel account** in the Foundation's name, developer as collaborator; import the GitHub repo; region is set by `vercel.json` (Frankfurt, beside the database).
3. **Blob store** (Storage → Blob → connect to the project) — adds `BLOB_READ_WRITE_TOKEN`.
4. **Environment variables** (Production and Preview): `DATABASE_URL` (Neon `main`, pooled), `PAYLOAD_SECRET` (`openssl rand -base64 32`), `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`; Production only: `SITE_URL` = the `*.vercel.app` address until cutover, then `https://www.ntulifoundation.org`.
5. **Before the first deploy:** run `npx payload run scripts/check-richtext.ts` and `BLOB_READ_WRITE_TOKEN=… npx payload run scripts/upload-media-to-blob.ts` (dry run first, then for real).
6. **Adobe Fonts:** add the `*.vercel.app` domain and `ntulifoundation.org` + `www.` to kit `kew7yxz`.
7. **First deploy → test on the preview address:** the spec's "Verification before cutover" list, plus: log in, invite yourself as an Editor, publish and unpublish a story, preview a draft, check `/sitemap.xml` and `/robots.txt`.
8. **Cutover (Phase 5)** — the spec's Cutover section verbatim in checklist form (lower TTL a day ahead; `A` + `CNAME` only, never nameservers; keep cPanel two weeks), plus: Vercel Pro upgrade at cutover; set `SITE_URL` to the real domain and redeploy; in Google Search Console, remove the old `sitemap.xml` and submit `https://www.ntulifoundation.org/sitemap.xml` (URLs change from `.html` to clean addresses; the 301s carry the old ones); request indexing of the home page.
9. **Rollback:** Vercel "Promote previous deployment"; DNS back to cPanel within the two-week window.

- [ ] **Step 1:** write it; every variable name and path in it must exist in the code (check each).
- [ ] **Step 2: Commit** — `Add the deploy and cutover runbook`

---

### Task 10: Verification

- [ ] **Step 1:** `npm test`, `typecheck`, `check:generated`, `smoke` (now including sitemap/robots), `npm run build` route table → all pass; public routes `○`.
- [ ] **Step 2:** raw normalised-HTML diff (`scripts/fingerprint.mjs`'s `normalise()`) of the six routes against `main` (`49b230e`): the only differences are the home page's JSON-LD (`sameAs` now populated) and — if events are showing — the events JSON-LD. Re-baseline `scripts/fingerprint.mjs` with one diff-backed line.
- [ ] **Step 3:** axe across the admin (News edit with the new group, lists with the new badge) and the preview banner → no WCAG 2.2 A/AA violations.
- [ ] **Step 4:** validate the structured data: every JSON-LD block parses, and `@type`s/required properties match the Task 4 interfaces.
- [ ] **Step 5:** confirm the database is exactly as found (counts per collection, Site settings unchanged, no test items, `payload_migrations` = the baseline row only). **Commit** — `Re-baseline page fingerprints for the populated sameAs`

## Definition of done

- [ ] Sitemap, robots, structured data, article overrides and draft preview work; previews are never indexed; visitors never see drafts
- [ ] Admin shows "unpublished changes" correctly; Instagram accepts only posts/reels
- [ ] The current database is baselined; `payload migrate` runs clean and non-interactively; push is off
- [ ] Deploy scripts dry-run clean; `docs/deploy.md` covers account → deploy → cutover → rollback
- [ ] All checks pass; fingerprints re-baselined with reasons; axe clean

## Still needed from the product owner (not code)

Vercel account · Neon `development` branch · SMTP details · a new link for "Never lose the child inside you" (or a decision to remove it).
