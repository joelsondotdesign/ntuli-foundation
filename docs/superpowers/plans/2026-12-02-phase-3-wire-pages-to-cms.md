# Phase 3 — Wire the Public Site to the CMS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every piece of client-editable content on the public site — news, events, archive, Our team, footer/contact/socials, section switches — comes from Payload, updates within seconds of publishing, and the existing content is migrated in so the site looks the same on day one.

**Architecture:** Public pages stay statically generated. They read Payload through the Local API *as the public* (`overrideAccess: false`, no user), so drafts can never render. Pure mapping/formatting functions sit between Payload documents and the existing JSX, so markup and class names don't change. Payload `afterChange`/`afterDelete` hooks call `revalidatePath` for exactly the affected paths; a one-hour site-wide `revalidate` covers time-based changes (an event passing, the footer year).

**Tech Stack:** Next.js 16.4 App Router · Payload 3.94.2 Local API · `@payloadcms/richtext-lexical` (`/react` and `/html`) · node:test with `--experimental-strip-types`

**Spec:** `docs/superpowers/specs/2026-07-29-cms-design.md`

**Scope note (deviation from the spec's phase list, agreed 2026-12-02):** the spec lists section toggles, article pages and revalidation under Phase 4. They are pulled into Phase 3 because a page wired to the CMS without them is broken: edits never appear without revalidation, and an "article on this site" story would link to a 404. Phase 4 keeps: SEO extras (per-article metadata overrides, `sameAs`, Event structured data, `sitemap.xml`, `robots.txt`), draft preview, production migrations and deploy.

## Global Constraints

- Next stays `>=16.4.5 <17.0.0`; every `payload`/`@payloadcms/*` package stays pinned at exactly `3.94.2`.
- **`public/assets/css/main.css` must not change.** New styling (article page only) goes in a new file.
- **Markup and class names on existing pages stay identical**; only the data inside them changes. Copy the JSX from the current page, then replace literals with fields.
- All six existing public routes stay statically generated (`○` in the build output, ISR allowed). No `cookies()`, `headers()`, `searchParams` or `export const dynamic` on public pages. No client-side data fetching on public pages.
- **Public reads go through `src/lib/content/queries.ts` only**, always `overrideAccess: false` with no user — Payload's access rules then return published documents only.
- **Blank means absent:** a text field is blank if it is `null`, `undefined`, `""` or whitespace-only (Site settings → Social: clearing a field in the admin stores `""`).
- Dates and times render in `Africa/Johannesburg`. Site date format: `30 apr 2026` (lowercase month). Event block: day `15`, month `Aug 2026`.
- British/South African spelling in all copy and admin text. The client is non-technical.
- Secrets live in `.env.local`; never print, commit or paste a value.

## Review Focus

1. **A published story with a newer unsaved-to-live draft** — the public page must show the *published* version, never the draft text. → Task 2, Step 4.
2. **A social URL cleared in the admin** is stored as `""`; that icon must disappear, as must one that is whitespace. → Task 1, `visibleSocials` tests.
3. **An event later today in South Africa** must still count as upcoming, and one at 23:30 SAST must show the right day for a visitor anywhere. → Task 1, `eventDateParts`/`isUpcoming` tests.
4. **A fresh database where Site settings was never saved** (every field `null`) — every page must still render, with the footer simply omitting what's missing. → Task 4, Step 2.
5. **An archive video with no image and no YouTube thumbnail** (Instagram-only) must render as a text card with its excerpt, never a broken `<img>`. → Task 7, `archiveDocToEntry` tests.

---

## File Structure

| File | Responsibility |
|---|---|
| `src/lib/content/format.ts` | Pure formatting: dates, event blocks, socials, media URLs, focal point, tel links, home section rules |
| `src/lib/content/archive.ts` | Pure: the `ArchiveEntry` view type and the Archive/News → card mappers |
| `src/lib/content/revalidate.ts` | Pure `pathsFor()` + the `revalidate()` side-effect wrapper + hook factories |
| `src/lib/content/queries.ts` | The only module public pages use to read Payload. Server-only |
| `src/lib/content/*.test.mjs` | node:test for the three pure modules |
| `src/components/Footer.tsx` | Footer from Site settings |
| `src/components/SiteChrome.tsx` | Passes settings to the footer; cookie notice switch |
| `src/app/(site)/layout.tsx` | Site-wide `revalidate = 3600` |
| `src/app/(site)/page.tsx`, `news/page.tsx`, `archive/page.tsx`, `our-team/page.tsx` | Wired to queries |
| `src/app/(site)/news/[slug]/page.tsx` | NEW: on-site article page |
| `public/assets/css/article.css` | NEW: article page styling only |
| `src/components/ArchiveGrid.tsx` | Takes `ArchiveEntry` from the new module; renders `bodyHtml` |
| `src/data/archive.ts` | DELETED once migrated |
| `src/collections/News.ts` | + `linkLabel`, `creditLine` fields; revalidation hooks |
| `src/collections/Archive.ts` | + `orderable: true`; revalidation hooks |
| `src/collections/Events.ts`, `Team.ts`, `Media.ts`, `src/globals/SiteSettings.ts` | Revalidation hooks |
| `scripts/migrate-content.ts` | NEW: idempotent migration of today's content into Payload |

---

### Task 1: Pure formatting helpers

**Files:**
- Create: `src/lib/content/format.ts`, `src/lib/content/format.test.mjs`

**Interfaces:**
- Consumes: types from `src/payload-types.ts` (`Media`, `SiteSetting`), type-only imports
- Produces:
  - `siteDate(iso: string): string`
  - `eventDateParts(iso: string): { day: string; monthYear: string }`
  - `eventWhere(location: string, iso: string): string`
  - `isUpcoming(iso: string, now: Date): boolean`
  - `isBlank(v: string | null | undefined): boolean`
  - `visibleSocials(s: Partial<SiteSetting>): Array<{ key: "x" | "instagram" | "youtube" | "facebook" | "linkedin"; href: string; label: string }>`
  - `mediaSrc(m: number | Media | null | undefined, size?: "thumb" | "card" | "hero"): string | null`
  - `focalStyle(m: number | Media | null | undefined): { objectPosition: string } | undefined`
  - `telHref(phone: string): string`
  - `showEventsSection(showHomeEvents: boolean | null | undefined, upcoming: number): boolean`
  - `showNewsSection(showHomeNews: boolean | null | undefined, stories: number): boolean`

The module must use only type imports from Payload, and relative paths (no `@/`), so node's type stripping can load it.

- [ ] **Step 1: Write the failing tests** in `src/lib/content/format.test.mjs` (pattern: `src/lib/youtube.test.mjs`)

```js
assert.equal(siteDate("2026-04-30T10:00:00.000Z"), "30 apr 2026");
assert.equal(siteDate("2026-04-29T22:30:00.000Z"), "30 apr 2026"); // 00:30 SAST
assert.deepEqual(eventDateParts("2026-10-02T22:00:00.000Z"), { day: "03", monthYear: "Oct 2026" });
assert.equal(eventWhere("146 10th Road, Kew, Johannesburg", "2026-08-15T08:00:00.000Z"), "146 10th Road, Kew, Johannesburg · 10:00");
assert.equal(eventWhere("The teaching floor, Kew · Schools programme", "2026-09-11T22:00:00.000Z"), "The teaching floor, Kew · Schools programme"); // 00:00 SAST → no time
// Review Focus 3: later today (SAST) is still upcoming
assert.equal(isUpcoming("2026-12-02T16:00:00.000Z", new Date("2026-12-02T08:00:00.000Z")), true);
assert.equal(isUpcoming("2026-12-02T07:59:00.000Z", new Date("2026-12-02T08:00:00.000Z")), false);
assert.deepEqual(eventDateParts("2026-12-02T21:30:00.000Z"), { day: "02", monthYear: "Dec 2026" }); // 23:30 SAST
// Review Focus 2
assert.deepEqual(visibleSocials({ x: "https://x.com/ntulifdn", instagram: "", youtube: "   ", facebook: null }).map((s) => s.key), ["x"]);
assert.equal(visibleSocials({ x: " https://x.com/ntulifdn " })[0].href, "https://x.com/ntulifdn");
assert.equal(visibleSocials({ linkedin: "https://linkedin.com/company/x" })[0].label, "The Ntuli Foundation on LinkedIn");
// order is always x, instagram, youtube, facebook, linkedin
assert.deepEqual(visibleSocials({ linkedin: "a", x: "b", youtube: "c" }).map((s) => s.key), ["x", "youtube", "linkedin"]);
assert.equal(mediaSrc({ url: "/a.webp", sizes: { card: { url: "/a-1024.webp" } } }, "card"), "/a-1024.webp");
assert.equal(mediaSrc({ url: "/a.webp", sizes: { card: { url: null } } }, "card"), "/a.webp");
assert.equal(mediaSrc(12), null); // unpopulated relation
assert.equal(focalStyle({ focalX: 50, focalY: 50 }), undefined);
assert.deepEqual(focalStyle({ focalX: 30, focalY: 20 }), { objectPosition: "30% 20%" });
assert.equal(telHref("+27 83 459 3423"), "tel:+27834593423");
assert.equal(showEventsSection(true, 0), false);   // auto-hide when empty
assert.equal(showEventsSection(null, 2), false);   // default off
assert.equal(showNewsSection(null, 3), true);      // default on
assert.equal(showNewsSection(true, 0), false);
```

- [ ] **Step 2: Run and confirm failure** — `npm test` → FAIL, cannot find module `./format.ts`.

- [ ] **Step 3: Implement `src/lib/content/format.ts`.** Use `Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Johannesburg" })` via `formatToParts`, with the site's own month table `["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]` (newer ICU gives "Sept"). `eventWhere` appends ` · HH:mm` unless the SAST time is `00:00`. Social labels: `The Ntuli Foundation on X` / `Instagram` / `YouTube` / `Facebook` / `LinkedIn` (the current footer's `aria-label`s).

- [ ] **Step 4: Run** `npm test` → all pass, including the 16 existing tests.

- [ ] **Step 5: Commit** — `Add pure formatting helpers for CMS-driven pages`

---

### Task 2: The public query layer

**Files:**
- Create: `src/lib/content/queries.ts`

**Interfaces:**
- Consumes: `@payload-config`, `payload`'s `getPayload`
- Produces (all `async`, all public-access):
  - `getSettings(): Promise<Partial<SiteSetting>>` — on a never-saved global Payload returns its defaults with other fields `null`; callers must tolerate any field being `null`
  - `getHomeNews(): Promise<News[]>` — 3 newest by `date`
  - `getNewsList(): Promise<News[]>` — newest first, limit 100
  - `getUpcomingEvents(now?: Date): Promise<Event[]>` — `startDate >= now`, soonest first
  - `getTeam(): Promise<{ founders: Team[]; team: Team[] }>` — each in `_order` order
  - `getArticle(slug: string): Promise<News | null>` — `storyType = "article"` only
  - `getArticleSlugs(): Promise<string[]>`

Every call: `overrideAccess: false`, `depth: 1`, no `draft` flag, no `user`. Cache the Payload instance at module level (`let cached: Promise<Payload>`).

- [ ] **Step 1: Implement the functions above (except `getArchiveEntries`).**

- [ ] **Step 2: Verification script (not committed).** In `.context/tmp/q.ts`, run with `npx payload run .context/tmp/q.ts`: create a *draft-only* news item titled `QUERY CHECK DRAFT` (`draft: true`, `_status: "draft"`), call `getNewsList()`, assert no item has that title, then delete it. Expected: assertion passes.

- [ ] **Step 3: Same script, published-with-draft case (Review Focus 1).** Create and publish `QUERY CHECK`, then save a draft update with title `QUERY CHECK — UNPUBLISHED EDIT` (`draft: true`). `getNewsList()` must contain `QUERY CHECK` and not the edited title. Delete it. Expected: pass.

- [ ] **Step 4: Run** `npm run typecheck` → pass.

- [ ] **Step 5: Commit** — `Add the public content query layer`

---

### Task 3: Revalidation

**Files:**
- Create: `src/lib/content/revalidate.ts`, `src/lib/content/revalidate.test.mjs`
- Modify: `src/collections/News.ts`, `Events.ts`, `Archive.ts`, `Team.ts`, `Media.ts`, `src/globals/SiteSettings.ts`, `src/app/(site)/layout.tsx`

**Interfaces:**
- Produces:
  - `type Revalidatable = "news" | "events" | "archive" | "team" | "media" | "site-settings"`
  - `pathsFor(kind: Revalidatable, doc: Record<string, unknown>, prev?: Record<string, unknown> | null): string[] | "all"`
  - `revalidate(paths: string[] | "all"): void` — calls `revalidatePath(p)` per path, or `revalidatePath("/", "layout")` for `"all"`; wraps in `try/catch` and logs, because hooks also run from `payload run` scripts where Next's cache is absent
  - `revalidateHooks(kind)` → `{ afterChange: [...]; afterDelete: [...] }` for collections, and the global's `afterChange`. Every hook returns early when `req.context.disableRevalidate` is true (the migration script sets it)

- [ ] **Step 1: Failing tests**

```js
assert.deepEqual(pathsFor("events", {}), ["/"]);
assert.deepEqual(pathsFor("archive", {}), ["/archive"]);
assert.deepEqual(pathsFor("team", {}), ["/our-team"]);
assert.equal(pathsFor("site-settings", {}), "all");
assert.equal(pathsFor("media", {}), "all");
assert.deepEqual(pathsFor("news", { storyType: "link", alsoInArchive: false }).sort(), ["/", "/news"]);
assert.deepEqual(pathsFor("news", { storyType: "article", slug: "b", alsoInArchive: true }, { storyType: "article", slug: "a", alsoInArchive: false }).sort(),
  ["/", "/archive", "/news", "/news/a", "/news/b"]); // renamed slug: old page must go too
assert.deepEqual(pathsFor("news", { storyType: "link", alsoInArchive: false }, { alsoInArchive: true }).sort(), ["/", "/archive", "/news"]); // unticked
```

- [ ] **Step 2: Run** `npm test` → FAIL (module missing).
- [ ] **Step 3: Implement** `revalidate.ts`; add the hooks to all five collections and the global (append to any existing hook arrays — News, Archive and Users already have hooks).
- [ ] **Step 4: In `src/app/(site)/layout.tsx` add** `export const revalidate = 3600;` with a comment: events that pass and the footer year need time-based refresh even when nobody publishes.
- [ ] **Step 5: Run** `npm test` and `npm run typecheck` → pass. `npm run build` → the six public routes still `○` (now with a 1h revalidate).
- [ ] **Step 6: Commit** — `Revalidate the affected pages when content changes`

---

### Task 4: Footer and chrome from Site settings

**Files:**
- Modify: `src/components/Footer.tsx`, `src/components/SiteChrome.tsx`

**Interfaces:**
- Consumes: `getSettings`, `visibleSocials`, `telHref`, `isBlank`
- Produces: `SiteChrome` becomes `async`; `Footer` takes `{ settings: Partial<SiteSetting> }`

- [ ] **Step 1: Wire it.** Blurb, email (`mailto:`), phone (`telHref`), address lines, newsletter label, motto, social icons in `visibleSocials` order, `© {current year in SAST}`. The subscribe link uses the settings email. `CookieNotice` renders only when `showCookieNotice !== false`. Facebook and LinkedIn icons: copy the two `<svg>` blocks from `git show 4be8779:index.html` (footer `.social`), converted to JSX with the existing `SOCIAL_SVG_PROPS`. Any blank text field omits its own element (`<li>`, `<p>`) — never renders an empty one.
- [ ] **Step 2 (Review Focus 4):** temporarily stub `getSettings` to return all-`null` (local edit, not committed), `npm run build`, open `/` — it renders, the footer has no contact `<li>`s and no icons, and no `null`/`undefined` text appears. Revert the stub.
- [ ] **Step 3:** with the real settings, compare the footer's visible text on `/` against the pre-Phase-3 build: identical except anything the client has changed in Site settings.
- [ ] **Step 4: Commit** — `Drive the footer and cookie notice from Site settings`

---

### Task 5: Home page — From the threshold and Upcoming events

**Files:**
- Modify: `src/app/(site)/page.tsx` (sections at the current lines ~189–265)

**Interfaces:**
- Consumes: `getSettings`, `getHomeNews`, `getUpcomingEvents`, `siteDate`, `eventDateParts`, `eventWhere`, `mediaSrc`, `showEventsSection`, `showNewsSection`

- [ ] **Step 1:** Events section renders only when `showEventsSection(...)`; when it doesn't, the `<section>` is omitted entirely (replacing today's `hidden` attribute). Rows: `.event-date` from `eventDateParts`, `<p className="where">` from `eventWhere`, action: `button` → `<a className="btn btn-outline event-cta" href={actionUrl}>`; `label` → `<span className="status event-cta">`; `none` → nothing. "Enquire about a date" uses `mailto:{settings.email}?subject=Events`.
- [ ] **Step 2:** "Latest" renders only when `showNewsSection(...)`. Each row: link-out → `<a className="news-row reveal" href={linkUrl} target="_blank" rel="noopener">`; article → same class, `href={"/news/" + slug}`, no `target`. Thumb: `mediaSrc(image, "card")`, `alt` from the media's alt text. Meta: `siteDate(date)` and the category label.
- [ ] **Step 3: Run** `npm run build` → `/` still `○`. Then `npm run smoke` → pass.
- [ ] **Step 4: Commit** — `Drive the home page's news and events from the CMS`

---

### Task 6: News page, and the two new News fields

**Files:**
- Modify: `src/collections/News.ts`, `src/app/(site)/news/page.tsx`

**Interfaces:**
- Produces on `News`: `linkLabel?: string | null` — "Button label", admin description "The words on the featured story's button, e.g. View the book. Leave blank for “Read the story” (or “Read the article”)."; `creditLine?: string | null` — "Archive credit line", shown only when `alsoInArchive`, description "The small line under the title in the Archive, e.g. 2026 · Poetry collection · Botsotso. Leave blank to use the year and category."

- [ ] **Step 1:** Add both fields (in the main column, after `linkUrl`/`body` respectively) and run `npm run generate:types`.
- [ ] **Step 2:** `/news`: the newest story is `.featured` (thumb `mediaSrc(image, "hero")`, `summary` as the paragraph, button `linkLabel ?? "Read the story"` for link-outs / `?? "Read the article"` for articles, link-outs open in a new tab). The rest are `.earlier` `news-row`s exactly as on the home page. With no published stories, render the hero and an empty `main` — no featured section.
- [ ] **Step 3:** `npm run typecheck`, `npm run build` (`/news` `○`), `npm run check:generated` → pass.
- [ ] **Step 4: Commit** — `Drive the News page from the CMS; add button label and archive credit line`

---

### Task 7: Archive page

**Files:**
- Create: `src/lib/content/archive.ts`, `src/lib/content/archive.test.mjs`
- Modify: `src/collections/Archive.ts` (`orderable: true`), `src/lib/content/queries.ts` (`getArchiveEntries`), `src/components/ArchiveGrid.tsx`, `src/app/(site)/archive/page.tsx`
- Delete: `src/data/archive.ts`

**Interfaces:**
- Produces:
  - `type ArchiveEntry` — as today (`src/data/archive.ts`) but `body?: string[]` becomes `bodyHtml?: string`, and `placeholder` is removed
  - `archiveDocToEntry(doc: Archive, bodyHtml: string | null): ArchiveEntry`
  - `newsDocToEntry(doc: News, bodyHtml: string | null): ArchiveEntry`
  - `getArchiveEntries()`: news with `alsoInArchive` (newest first) then Archive entries in `_order`; rich text → HTML with `convertLexicalToHTML` from `@payloadcms/richtext-lexical/html`

- [ ] **Step 1: Failing tests**

```js
const video = { type: "video", title: "Eating my Art", creditLine: "Documentary · HISTORY AFRICA", embed: { provider: "youtube", id: "EQwz7M7ZlqM", start: 44 }, thumbnailUrl: "https://i.ytimg.com/vi/EQwz7M7ZlqM/hqdefault.jpg", image: null };
assert.deepEqual(archiveDocToEntry(video, "<p>x</p>"), { kind: "Video", title: "Eating my Art", meta: "Documentary · HISTORY AFRICA", image: "https://i.ytimg.com/vi/EQwz7M7ZlqM/hqdefault.jpg", embed: { provider: "youtube", id: "EQwz7M7ZlqM", start: 44 }, bodyHtml: "<p>x</p>" });
// Review Focus 5: Instagram-only, no image → text card with excerpt, no image key
const insta = archiveDocToEntry({ type: "video", title: "Reel", embed: { provider: "instagram", url: "https://www.instagram.com/reel/abc" }, thumbnailUrl: null, image: null }, "<p>Studio afternoon.</p>");
assert.equal(insta.image, undefined);
assert.equal(insta.excerpt, "Studio afternoon.");
const pdf = archiveDocToEntry({ type: "writing", title: "Essay", pdf: { url: "/api/media/file/essay.pdf" }, linkUrl: " ", image: null }, null);
assert.equal(pdf.pdf, "/api/media/file/essay.pdf");
assert.equal(pdf.link, undefined); // blank link URL → no button
const news = { title: "Palestine in My Heart: a new poetry collection by Pitika Ntuli", date: "2026-04-30T10:00:00.000Z", category: "book", summary: "A new poetry collection.", storyType: "link", linkUrl: "https://www.amazon.fr/x", linkLabel: "View the book", creditLine: "2026 · Poetry collection · Botsotso", image: { url: "/b.webp", sizes: { card: { url: "/b-1024.webp" } } } };
assert.deepEqual(newsDocToEntry(news, null), { kind: "Writing", title: news.title, meta: "2026 · Poetry collection · Botsotso", image: "/b-1024.webp", excerpt: "A new poetry collection.", bodyHtml: "<p>A new poetry collection.</p>", link: { href: "https://www.amazon.fr/x", label: "View the book" } });
assert.equal(newsDocToEntry({ ...news, creditLine: null }, null).meta, "2026 · Book");
assert.deepEqual(newsDocToEntry({ ...news, storyType: "article", slug: "p", linkLabel: null }, "<p>Body</p>").link, { href: "/news/p", label: "Read the article" });
assert.equal(newsDocToEntry({ ...news, summary: "<b>&" }, null).bodyHtml, "<p>&lt;b&gt;&amp;</p>"); // escaped
```

`excerpt` for archive docs is set **only when the card has no image** (text cards are the only place it shows): the plain text of `bodyHtml`, first 160 characters. For news it is always `summary`. The default `meta` for news is `{year in SAST} · {category label}`.

- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement `archive.ts`, `getArchiveEntries`, `orderable: true`.
- [ ] **Step 4:** `ArchiveGrid`: import the type from `@/lib/content/archive`; overlay `.prose` renders `<div className="prose" dangerouslySetInnerHTML={{ __html: item.bodyHtml ?? "" }} />` (HTML from Payload's converter, which escapes text); delete the `placeholder` branch of `OverlayMedia`. `key` uses `kind + title`.
- [ ] **Step 5:** archive page server component: `<ArchiveGrid entries={await getArchiveEntries()} />`; delete `src/data/archive.ts`; `grep -r "data/archive" src` → nothing.
- [ ] **Step 6:** `npm test`, `npm run typecheck`, `npm run build` (`/archive` `○`) → pass. View source of `/archive`: the cards' titles are in the HTML (the Archive is now server-rendered and indexable).
- [ ] **Step 7: Commit** — `Render the Archive from the CMS, merging News flagged for it`

---

### Task 8: Our team page

**Files:**
- Modify: `src/app/(site)/our-team/page.tsx`

- [ ] **Step 1:** Founders section from `getTeam().founders`, team section from `.team`, each section omitted when its group is empty. Per person: `<img src={mediaSrc(photo, "card")} alt={photo.alt} style={focalStyle(photo)} />`, `h3` name, `.role`, `p.bio`. The page heading and intro stay hard-coded (spec non-goal).
- [ ] **Step 2:** `npm run build` → `/our-team` `○`; `npm run smoke` → pass.
- [ ] **Step 3: Commit** — `Drive Our team from the CMS`

---

### Task 9: On-site article pages — design checkpoint

**Files:**
- Create: `src/app/(site)/news/[slug]/page.tsx`, `public/assets/css/article.css`

**Interfaces:**
- Consumes: `getArticle`, `getArticleSlugs`, `RichText` from `@payloadcms/richtext-lexical/react`, `pageMetadata` from `@/lib/site`

- [ ] **Step 1:** `generateStaticParams` from `getArticleSlugs()`; `dynamicParams = true` (an article published later renders on first visit); `notFound()` when `getArticle` returns null. `generateMetadata`: title `"{title} | Ntuli Foundation"`, description = summary, path `/news/{slug}`, OG image = the story image (`hero` size).
- [ ] **Step 2:** Layout from existing site patterns only: `SiteChrome variant="bone"`, `page-hero flat` with eyebrow linking back to "News", `h1.display` title, meta line (date + `.chip`), the image, then the body in a readable column. `article.css` (loaded with `<link rel="stylesheet" href="/assets/css/article.css" precedence="default" />` in this page only) styles just the body column: measure ~66ch, `--ink` text, headings in `--navy`, link and blockquote styles, using `main.css`'s custom properties — no new colours, no edits to `main.css`.
- [ ] **Step 3:** Create a draft article in the admin, publish it, open `/news/<slug>`; screenshot desktop and mobile. **Stop and send the screenshots to the product owner for design approval before committing.** Delete the test article afterwards.
- [ ] **Step 4:** `npm run build`, `npm run smoke` → pass.
- [ ] **Step 5: Commit** — `Add on-site article pages`

---

### Task 10: Migrate today's content

**Files:**
- Create: `scripts/migrate-content.ts` (run with `npx payload run scripts/migrate-content.ts`)

**Interfaces:**
- Consumes: Payload Local API; `public/assets/img/*`

**Before running:** delete the temporary design-review content seeded on 2026-12-02 — news 15–18, events 15–17, archive 15–17, team 1–4, media 10–17 — confirming each document's title/filename first (do not delete anything else).

The script is **idempotent**: it finds each item by its natural key (news/events/archive `title`, team `name`, media `filename`) and updates instead of duplicating. It passes `context: { disableRevalidate: true }` (and `revalidate()` must honour it). Every value comes from the current pages at the pre-Phase-3 commit — copy, don't paraphrase:

| Content | Source | Notes |
|---|---|---|
| 3 news stories | `src/app/(site)/news/page.tsx` + `src/data/archive.ts` | `date` at 10:00Z (noon SAST). Summaries: Palestine = the featured paragraph; Junkyard and Freedom = their archive `excerpt`. `linkUrl` = the exact hrefs. `linkLabel` and `creditLine` = the archive entry's `link.label` and `meta`. `alsoInArchive: true`. Images: `news-book.jpg`, `news-junkyard.webp`, `news-freedom.jpg` with the page's alt texts. Published |
| 3 events | `src/app/(site)/page.tsx` | 15 Aug 2026 10:00 SAST, 12 Sep 2026 00:00 SAST, 3 Oct 2026 00:00 SAST; locations are the full `.where` text minus the `· 10:00`; actions as on the page. Published (they are past, so the site hides them) |
| 4 videos | `src/data/archive.ts` | `youtubeUrl` rebuilt from id + start (`…watch?v=EQwz7M7ZlqM&t=44s`), `creditLine` = `meta`, `description` = the `body` paragraphs as Lexical paragraphs. **"Never lose the child inside you" is saved as a draft** — its YouTube video no longer exists (oEmbed 404, checked 2026-12-02) |
| 4 people | `src/app/(site)/our-team/page.tsx` | In page order; photos and alts as on the page. Published |
| Site settings | current `Footer.tsx` | Only fills fields that are blank: X `https://x.com/ntulifdn`, Instagram `https://www.instagram.com/ntuli_foundation`, YouTube `https://www.youtube.com/@ntulifoundation` |

- [ ] **Step 1:** Write the script. Run it. Run it a second time → the counts printed are unchanged (no duplicates).
- [ ] **Step 2:** Open the admin as an Editor: the dashboard shows the three stories (newest featured), Our team shows 2 + 2 in page order, the Archive list shows 4 videos (one draft) in order.
- [ ] **Step 3: Commit** — `Migrate the site's existing content into the CMS`

---

### Task 11: Prove the site is unchanged, and that publishing works

**Files:**
- Modify: `scripts/fingerprint.mjs` (new baseline, with the reasons)

- [ ] **Step 1: Visible-content comparison.** Build `main` (pre-Phase-3) in a temporary worktree and this branch; for all six routes extract the visible text and the list of link `href`s and diff them. **The only allowed differences:**
  - `/`: the hidden Upcoming events section is no longer in the markup (it was `hidden`; it is still not shown)
  - all pages: `<img src>` paths now point at the media library
  - `/archive`: the three writing cards in date order (Palestine, Junkyard, Freedom), with meta/excerpt/overlay text from their News stories; "Never lose the child inside you" absent (draft)
  - `/our-team`: images may carry `object-position` when a focal point was set

  Anything else is a defect — fix it, don't document it.
- [ ] **Step 2: Live publish check** on `next build && next start`: as an Editor, publish a test story → it appears on `/` and `/news` within seconds without a rebuild; toggle "Upcoming events" on the dashboard with a future event → it appears on `/`; untick and delete → both gone. Delete the test content.
- [ ] **Step 3:** Run `npm test`, `npm run typecheck`, `npm run check:generated`, `npm run smoke` → all pass. Update the fingerprint baseline in `scripts/fingerprint.mjs` with one line per page saying why it moved.
- [ ] **Step 4:** Re-run the admin axe audit (zero WCAG 2.2 A/AA violations) — the News and Archive forms changed.
- [ ] **Step 5: Commit** — `Re-baseline page fingerprints after wiring to the CMS`

---

## Definition of done

- [ ] Every editable thing in the spec's Goals changes the public site within seconds of publishing, with no rebuild
- [ ] Drafts and unpublished edits never appear publicly
- [ ] The six existing pages are statically generated; the site looks as it did, with only the listed differences
- [ ] `src/data/archive.ts` is gone; the Archive is server-rendered
- [ ] `npm test`, `typecheck`, `check:generated`, `smoke` pass; axe audit clean
- [ ] Content migrated; the temporary design-review content deleted

## Carried over from the Phase 2 review (not in Phase 3's tasks)

Deliberately left for later, recorded so they aren't lost:

- **"Draft" badge on live items with unpublished edits.** The list and dashboard read the latest version, so a published story with a pending draft reads "Draft" — an editor may think it's off the site. Fix by checking whether a published version exists (`hasPublishedDoc` / main-table `_status`). Phase 3 follow-up, after Task 6.
- **Archive accepts an empty video** (no YouTube, no Instagram, no image) on publish. Add a publish-time check alongside Task 7.
- **Instagram accepts profile URLs**, which can't be embedded as a reel.
- **Phase 4, before the first deploy:** generate Payload migrations against a fresh Neon branch (not the dev database, which has used `push` and holds test content); add production start-up checks for `PAYLOAD_SECRET`, `DATABASE_URL`, `SITE_URL` (Blob and SMTP are already enforced on Vercel); rehearse the bootstrap — migrate, create the first Admin, invite an Editor, reset a password — on that branch. (A rehearsal on a throwaway Postgres on 2026-12-02 passed; repeat it on Neon.)
- **Phase 4, before the first deploy — the migrated images exist only on this laptop.** Task 10 ran without `BLOB_READ_WRITE_TOKEN`, so the seven migrated images (and their generated sizes — 16 files in all) were written to local disk under `/media/`, which is git-ignored, and their Media rows point at `/api/media/file/…`. A deploy would serve every one of them as a broken image. Before deploying, do one of: (a) upload everything in `/media/` to the Vercel Blob store under the same filenames, so the existing rows resolve; or (b) run `npx payload run scripts/migrate-content.ts` against the production database with `BLOB_READ_WRITE_TOKEN` set. Note (b) only uploads into a database with no Media rows yet: the script skips any image whose filename already exists. **First settle which database production is.** This note's previous bullet says a fresh Neon branch, but Task 10 put the real content into the dev database (the throwaway seed data is gone), so the dev database may now be the one to promote. Decide, then pick (a) or (b) to match.
