# Deploying the Ntuli Foundation site, and switching the domain over

This is a checklist for the product owner. Work through it in order and tick each box. Where it says "you should see", stop and check before carrying on. If you do not see it, stop and ask the developer.

Never paste a password, token or database address into a chat, an email or a document. Where this guide shows `<something-like-this>`, that is a placeholder for a value you copy from a dashboard.

## Read this first: protect the live content

The database on Neon (the `main` branch) is now the **live** site's database. Two things follow.

**1. Do this before any more local development.** Create a separate Neon branch called `development`, and point your computer at it. Until you do, anything done locally touches the live content.

**2. Until this work has been merged into `main` on GitHub, do not run `npm run dev` from any other copy (checkout or workspace) of this project.** Older copies of the code still reshape the database automatically when they start, and would try to push their older layout into the live database.

Changes to the layout of the content in future (a new field, a new collection) work like this: the developer runs `npx payload migrate:create <name>` on their own computer, against the `development` branch, and commits the new files in `src/migrations`. When that is deployed, the Vercel build applies them to the live database by itself (`payload migrate`).

**Before every production deploy**, check the migrations (see 5c in Part 5). If Payload ever says "It looks like you've run Payload in dev mode", **stop, do not deploy, and get the developer.** Deploying then would skip the migrations without telling you.

The Vercel build also checks this by itself. If a build fails with a message starting **"STOP: this database has been changed by Payload in dev mode"**, that check has caught it: nothing was deployed, the live site carries on as before. Do not try to redeploy; get the developer.

## Before launch: decisions for you

- [ ] **The archive item "Never lose the child inside you" is saved as a draft**, because its YouTube video no longer exists. Decide: replace the video link with a working one and publish it, or leave it as a draft (it will not appear on the site). In the admin: Archive, open the item, change the video link, then Publish.
- [ ] **Real social media URLs** for the Foundation are entered in the admin (Site settings), replacing any placeholders.
- [ ] Plan the **handover**: a short written guide and a screen recording of the four things the Foundation will actually do (add a news item, add an event, add an archive video, change contact details). A five-minute video gets rewatched; documentation rarely does.
- [ ] Make sure you can find the login for **domains.co.za** (where the domain's DNS is managed), before the day of the switch.
- [ ] Have the mailbox details ready from domains.co.za mail: host, port, username, password and the "from" address.

---

## Part 1. Neon: make a safe copy for development

Neon is where the database lives. You should already have a Neon project (Frankfurt).

- [ ] Sign in at neon.tech and open the project.
- [ ] Go to **Branches** and click **Create branch**. Name it `development`. For "Parent branch" choose `main`. Create it.
- [ ] You should see two branches: `main` (the live site) and `development`.
- [ ] Open the `development` branch, click **Connect**, and make sure **Connection pooling** is switched **on**. Copy the connection string (it looks like `postgresql://<user>:<password>@<host>-pooler.<region>.aws.neon.tech/<database>?sslmode=require`; the host contains `-pooler`).
- [ ] On the computer used for development, open the file `.env.local` in the project folder. Set the line `DATABASE_URL=` to the string you just copied. Save. Do not share this file.
- [ ] You should now see: running the site locally shows the same content as the live site, but anything you change locally no longer touches `main`.
- [ ] Also copy the **pooled** connection string for the `main` branch and keep it somewhere private (a password manager, for example) for Parts 4 and 5. Keep the `development` one too: Part 4 needs both.

## Part 2. Vercel account and project

- [ ] Sign up at vercel.com **in the Foundation's name** (the Foundation's own email address). Use the free Hobby plan for now. Nothing is paid until launch.
- [ ] Invite the developer: **Settings, Members** (or Team settings), add their email as a collaborator.
- [ ] Click **Add New, Project**. Connect GitHub, then choose the site's repository and click **Import**.
- [ ] Production branch: `main`. Framework should show Next.js. The region (Frankfurt, `fra1`, beside the database) and the build command are already set in `vercel.json`, so leave those alone.
- [ ] Click **Deploy**. This creates the project. **The first build will fail, and that is expected**: the settings it needs come in Parts 3 and 4. The build log names what is missing, in a line like `Missing settings on Vercel: DATABASE_URL, PAYLOAD_SECRET, BLOB_READ_WRITE_TOKEN, SITE_URL, SMTP_HOST. Add them in Project → Settings → Environment Variables, then redeploy.` Carry on with Part 3; you will redeploy in Part 7.

## Part 3. Blob storage (for images and PDFs)

- [ ] In the Vercel project, open **Storage**, click **Create** (or **Connect Store**), choose **Blob**, give it a name such as `ntuli-media`, and connect it to this project for **Production and Preview**.
- [ ] You should see `BLOB_READ_WRITE_TOKEN` appear under **Settings, Environment Variables**. You do not need to type it in.

## Part 4. Settings (environment variables)

Open the project, then **Settings, Environment Variables**. Add each of these. A value is typed once into the **Value** box. Choose the environments shown.

| Name | Value | Environments |
|---|---|---|
| `DATABASE_URL` | Add this **twice**. First the **pooled** connection string for Neon `main` (Part 1), for **Production** only. Then add `DATABASE_URL` again with the **pooled** string for the Neon `development` branch, for **Preview** only. | Production: `main`. Preview: `development` |
| `PAYLOAD_SECRET` | A long random string, at least 32 characters. Generate one by running `openssl rand -base64 32` in a Terminal and copying the result. Keep it private. | Production and Preview |
| `SMTP_HOST` | Mail server name from domains.co.za | Production and Preview |
| `SMTP_PORT` | Usually `587` (use `465` only if the host says so) | Production and Preview |
| `SMTP_USER` | The mailbox username | Production and Preview |
| `SMTP_PASS` | The mailbox password | Production and Preview |
| `SMTP_FROM` | An address the mailbox is allowed to send from, for example `noreply@ntulifoundation.org` | Production and Preview |
| `SITE_URL` | **Production only.** Until the domain switch: the site's `*.vercel.app` address, for example `https://<project-name>.vercel.app` (Vercel shows it on the project's Overview page, under Domains). Do not put a trailing slash. | Production only |
| `BLOB_READ_WRITE_TOKEN` | Added for you in Part 3 | Production and Preview |

Why two database strings: every build applies any new database changes first, so preview builds (test versions made from other GitHub branches) then only ever change the `development` copy, never the live data.

What these are for: the invitation and password-reset emails sent from the admin contain links, and `SITE_URL` decides where those links point. Until the switch-over, the real domain still shows the old site, so the links must point at the `*.vercel.app` address.

If a required setting is missing, the build stops and names the missing setting. That is intended: fix it and redeploy.

## Part 5. Before the first deploy: three checks from your computer

These run on **the computer that has the project's `media` folder** (the 16 images and PDFs). Open a Terminal in the project folder. None of them changes the database.

- 5a and 5b only read the content, and the `development` branch is a copy of `main` made in Part 1, so they use your everyday setting from Part 1. Nothing to change.
- 5c must look at `main` itself (the live database), so for that one check you give it the `main` string, in the way shown there.

**Typing a secret safely.** Never type a token or a connection string as part of a command: the Mac saves every command you type in a history file, and closing the window does not stop that. Instead use `read -rs`, as shown in 5b and 5c. It asks for the value without showing it on screen, and keeps it only in that Terminal window's memory, so it never reaches the history file; `unset` at the end of the command removes it again.

**5a. Check the rich text**

- [ ] Run: `npx payload run scripts/check-richtext.ts`
- [ ] You should see no problems listed, and the command ends without an error (exit code 0, which on a Mac you can check by running `echo $?` straight after: it should print `0`). If it lists any "node type" problems, stop and tell the developer.

**5b. Upload the images and PDFs to Blob**

The upload needs the Blob token. Do not save it in a file, and do not type it into a command (see "Typing a secret safely" above).

- [ ] First do a **dry run**, with no token. Run: `npx payload run scripts/upload-media-to-blob.ts`
- [ ] You should see a "would upload" line for each of the 16 files, and a last line `16 to upload, 0 missing.` If any file is reported "MISSING on disk", stop and tell the developer.
- [ ] In Vercel: **Storage**, open the Blob store, find the **read-write token** (or **Settings, Environment Variables**, click the eye icon next to `BLOB_READ_WRITE_TOKEN`) and copy it.
- [ ] In the Terminal, type `read -rs BLOB_READ_WRITE_TOKEN` and press Enter. Paste the token (Cmd+V) and press Enter. Nothing appears on screen while you paste; that is deliberate.
- [ ] Then type this line exactly and press Enter:
  `export BLOB_READ_WRITE_TOKEN && npx payload run scripts/upload-media-to-blob.ts; unset BLOB_READ_WRITE_TOKEN`
- [ ] You should see `uploaded <file name>` for each of the 16 files and a last line `16 uploaded, 0 skipped, 0 failed or missing.` (If you run it again, each file shows `skipped <file name> (already in Blob)` instead, which is fine.) If you see any `FAILED` or `MISSING` line, stop and tell the developer.

**5c. Check the migrations (before every production deploy, including this first one)**

This one needs the **production** (Neon `main`) connection string. Do not edit `.env.local` for it: your everyday setup stays pointed at `development`. Give it the string for this one run, the same safe way as the token in 5b.

- [ ] In the Terminal, type `read -rs DATABASE_URL` and press Enter. Paste the pooled `main` connection string from Part 1 (just the address, starting `postgresql://`, without quotes) and press Enter. Nothing appears on screen; that is deliberate.
- [ ] Then type this line exactly and press Enter:
  `export DATABASE_URL && npx payload migrate:status; unset DATABASE_URL`
- [ ] You should see every migration listed as run (Yes), and **no** entry called "dev". On the very first deploy, some may show as not run; that is fine, the Vercel build applies them. If there is a "dev" entry, or Payload says "It looks like you've run Payload in dev mode", **stop and do not deploy. Get the developer.**

## Part 6. Adobe Fonts

The site's fonts come from Adobe Fonts (kit id `kew7yxz`). The kit only serves fonts to domains it lists.

- [ ] Sign in at fonts.adobe.com, go to **Web Projects** (or **Manage fonts, Web projects**) and open the project with the kit id `kew7yxz`.
- [ ] Under **Domains**, add: the site's `*.vercel.app` address (the host only, for example `<project-name>.vercel.app`, no `https://`), `ntulifoundation.org` and `www.ntulifoundation.org`.
- [ ] Save. You should see all three domains listed.

## Part 7. First deploy, and testing on the preview address

- [ ] In Vercel, **Deployments**, click **Redeploy** (or push to `main`) and wait for the build. You should see the status **Ready**. Near the top of the build log there is a line starting `OK:` from the migrations check (for example `OK: 2 migration record(s), none left by dev-mode push.`). You will see "Migrating: <name>" lines only when there is something new to apply, so a quiet log after that is fine.
- [ ] Click **Visit**. You should see the Ntuli Foundation site, with the correct fonts and images.
- [ ] Check the images come straight from Blob storage: on the **Our team** page, right-click a photo and choose **Open Image in New Tab**. The address of the new tab should start with `https://` and contain `.public.blob.vercel-storage.com/`, and the photo should show. If the address contains `/api/media/file/` instead, or the photo does not load, stop and tell the developer.
- [ ] Open the address followed by `/robots.txt`. It should say `Disallow: /` and have no Sitemap line. That is deliberate: until you set `SITE_URL` to the real address at the switch-over (Part 8), the test site hides itself from Google automatically, even on its `*.vercel.app` production address.
- [ ] Open the address followed by `/sitemap.xml`. You should see a list of page addresses.

Now go through the checks the spec requires before the switch-over:

- [ ] **Every page against the live site** (www.ntulifoundation.org): compare each page on desktop and on a phone, in both light and dark themes. They should look the same.
- [ ] **The two scrolling (pinned) animation sequences**: scroll through each by hand, in light and dark themes, and again with "reduce motion" switched on in your device's accessibility settings. They should play smoothly (with reduce motion on, they should not animate).
- [ ] **First-visit loader**: it appears on your first visit only, not when you move between pages. Also check the mobile menu, the cookie notice and the light/dark toggle.
- [ ] **Old links**: every old `.html` address (for example `/what-we-do.html` should go to `/what-we-do`) should redirect to the new clean address. Spot-check several. The developer can also run `npm run smoke`, which builds the site and checks this automatically.
- [ ] **The admin, used as an Editor, not as a developer.** Go to the site address followed by `/admin`.
  - [ ] Log in with your own account. You should see the admin dashboard.
  - [ ] Go to **People with access** and invite yourself (or a colleague) using a second email address, with the role **Editor**. You should receive an invitation email whose link points at the `*.vercel.app` address and lets you set a password. (If no email arrives, check the SMTP settings in Part 4 and the spam folder.)
  - [ ] Log in as that Editor. Create, edit, preview and publish one of each type: a **News item**, an **Event**, an **Archive entry**, an **Our team** member.
  - [ ] Upload an image and a PDF in **Images & PDFs**. Both should upload and show.
  - [ ] Paste a YouTube link into an Archive entry. It should show a working video.
  - [ ] **Publish and unpublish** a story: publish it and check it appears on the public site; unpublish it and check it disappears (it should disappear within seconds; if it is still there after a minute, stop and tell the developer).
  - [ ] **Preview a draft**: create a new News item and leave it as a draft. Click the admin's **Preview** button. You should see the real page with your unpublished text, only while you are signed in. Opening the same address in a private window should show the page as not found.
  - [ ] Delete the test items you created (or unpublish them) so they do not appear on the live site later.
- [ ] **Lighthouse before and after**: in Chrome, open the developer tools, **Lighthouse** tab, run it on the live site and on the preview for the home page. Write down the scores. Any drop should be a number, not an opinion; tell the developer if there is a drop.

## Part 8. The switch-over (Phase 5)

Do this only when Part 7 is fully ticked and you have agreed a date with the developer. The live site carries on untouched until the DNS records change.

**A day ahead**

- [ ] Log in at domains.co.za and find the DNS settings for `ntulifoundation.org`. Lower the **TTL** on the records you will change to the smallest value offered (so a mistake can be reversed quickly). Write down the current value of each record you will touch, so you can put it back.

**On the day**

- [ ] **Upgrade Vercel to Pro** (**$20 a month**). The free Hobby plan is for non-commercial use only and an organisation's official site on its own domain does not qualify. Do this when the domain is attached, not before. (Neon's free tier, Blob storage and the existing SMTP mailbox need no extra cost.)
- [ ] In Vercel, **Settings, Domains**, add `www.ntulifoundation.org` and `ntulifoundation.org`. Vercel will show you the exact DNS records to create. **Copy those values exactly from Vercel's screen; do not use values from anywhere else.** Do not change anything at domains.co.za yet.
- [ ] **Before touching DNS**, set **`SITE_URL`** (Production) to `https://www.ntulifoundation.org` (**Settings, Environment Variables**, edit, save), then **redeploy**: **Deployments**, the latest one, the three-dot menu, **Redeploy**. Wait until it shows **Ready**. This makes invitation and reset emails link to the real address, and opens the site to Google. Doing it now, before DNS, means the real domain never shows Google a "keep out" robots.txt, which Google can remember for up to a day.
- [ ] Open the `*.vercel.app` address followed by `/robots.txt`. It should now show `Allow: /` and a `Sitemap:` line. If it still says `Disallow: /`, check `SITE_URL` is exactly `https://www.ntulifoundation.org` (no trailing slash) and redeploy. Do not send any invitations until the DNS change below has taken effect: their links now point at the real address, which still shows the old site.
- [ ] Now, at domains.co.za, add the records Vercel shows: an `A` record and a `CNAME` record. **Do not change the nameservers**, and do not touch any `MX` records. That is what keeps email working.
- [ ] Back in Vercel, **Settings, Domains**: wait for both domains to show a tick (Valid configuration). Vercel issues the SSL certificate (the padlock) by itself. This can take a few minutes up to a few hours.
- [ ] Open `https://www.ntulifoundation.org`. You should see the new site with the padlock. Then look at what Vercel shows for `ntulifoundation.org` (the version without `www`) under Domains, and check that it behaves as Vercel says it will (usually it redirects to `www`).
- [ ] Open `https://www.ntulifoundation.org/robots.txt`. It should show `Allow: /` and a `Sitemap:` line.
- [ ] Send a test invitation or password reset. The link in the email should start with `https://www.ntulifoundation.org`.
- [ ] Send a test email to an address at the Foundation's domain from outside, to confirm email still arrives (MX untouched).

**Search Console** (search.google.com/search-console)

- [ ] Open the property for `ntulifoundation.org` (or add it if it does not exist and verify it).
- [ ] **Sitemaps**: remove the old `sitemap.xml` entry. Then add `https://www.ntulifoundation.org/sitemap.xml` (type `sitemap.xml` in the box) and Submit. The page addresses have changed from `.html` to clean addresses; the redirects carry the old addresses across.
- [ ] **URL inspection**: paste `https://www.ntulifoundation.org/` and click **Request indexing** for the home page.

**After**

- [ ] **Leave the cPanel files in place for two weeks.** Do not delete or cancel the old hosting. The old site is still there intact.
- [ ] After two weeks of stable running, decommission the old site (and only then).

## Part 9. If something goes wrong (rollback)

- [ ] **A bad deploy:** in Vercel, **Deployments**, find the last good one, open the three-dot menu and choose **Promote to Production** (also called "Instant Rollback"). The site returns to that version straight away. If the bad deploy included database changes, speak to the developer before rolling back.
  - **After the switch-over, only promote a deployment made after the switch-over** (after the `SITE_URL` redeploy in Part 8). Rolling back does not rebuild, so an older deployment keeps the settings it was built with: it would tell Google to stay away from the whole site, and its emails would link to the `*.vercel.app` address.
  - Afterwards, open `https://www.ntulifoundation.org/robots.txt` and check it shows `Allow: /`. If it shows `Disallow: /`, promote a newer deployment, or redeploy the latest one.
- [ ] **The domain itself:** at domains.co.za, put the DNS record(s) you changed back to the values you wrote down (the cPanel host). Because you lowered the TTL a day ahead, this takes effect quickly. This only works while the old cPanel site is still in place, so keep it for the two weeks.

---

## What's in this repo for deploys (for the developer)

**Vercel:** `vercel.json` sets `regions: ["fra1"]` and `buildCommand: "npm run vercel-build"`, which is `payload run scripts/check-migrations.ts && payload migrate && next build`. The first step exists because `payload migrate`, on finding a dev-push row (`payload_migrations.batch = -1`), prompts; with no one to answer, the prompt is cancelled and Payload calls `process.exit(0)`, so `&& next build` would carry on and deploy without running the migrations. `check-migrations.ts` fails the build first, with a message starting "STOP: this database has been changed by Payload in dev mode".

**Database:** Neon. `main` is production; `development` is the working branch. Payload's schema push is off (`push: false` in `payload.config.ts`); the schema changes only through migrations in `src/migrations` (currently `20261203_102624_baseline` and `20261203_102951_blob_storage_columns`). Workflow after a collection or global change: with `DATABASE_URL` pointing at the `development` branch, run `npx payload migrate:create <name>`, review and commit the files in `src/migrations`, then the Vercel build applies them with `payload migrate`. Before a production deploy, `npx payload migrate:status` against production should show every migration run and no "dev" entry. If Payload reports "It looks like you've run Payload in dev mode", do not deploy; the build's `check-migrations.ts` step also refuses. To clear it, check the live schema matches `src/migrations`, then delete the `batch = -1` row. The baseline's `down()` deliberately throws: rolling it back would drop every table.

**Scripts** (all run with `npx payload run <file>` and use the database in `DATABASE_URL`):

| Script | Purpose |
|---|---|
| `scripts/check-migrations.ts` | Read-only. First step of the Vercel build. Exit 1 if `payload_migrations` has a dev-push row (batch -1), otherwise 0, including when the table is empty or missing (a new database). |
| `scripts/check-richtext.ts` | Read-only. Finds rich text (News `body`, Archive `description`, documents and saved versions) the site cannot render. Exit 0 = fine, 1 = problems found. |
| `scripts/upload-media-to-blob.ts` | Copies the 16 files in `./media` to Vercel Blob under their own filenames (the bare filename is the address the plugin generates, since the existing rows have an empty `prefix` and no `_objectKey`). Dry run without `BLOB_READ_WRITE_TOKEN`; with it, uploads, skips what is already there, and exits 1 on any failure or missing file. Only reads the database. Must be run where `./media` exists. |
| `scripts/migrate-content.ts` | The earlier one-off import of the original site's content. Not part of deploying. |
| `scripts/smoke.mjs` (`npm run smoke`) | Builds the site, then checks that each page renders and old `.html` paths return 301. |

**Environment variables:**

| Name | Where | Used for |
|---|---|---|
| `DATABASE_URL` | Production, Preview, local | Neon pooled connection string: `main` for Production; `development` for Preview and locally, so preview builds' `payload migrate` never touches live data |
| `PAYLOAD_SECRET` | Production, Preview, local | At least 32 characters; the build fails on Vercel without it |
| `BLOB_READ_WRITE_TOKEN` | Production, Preview (added by connecting the Blob store) | Media storage; required on Vercel; locally unset means files go to `./media`. With it, media URLs are the files' public Blob addresses (`disablePayloadAccessControl: true`), so images never go through a function or the database |
| `SMTP_HOST` | Production required; Preview optional | Mail server. Unset locally prints emails to the console |
| `SMTP_PORT` | Optional (defaults to 587) | 465 switches on secure mode |
| `SMTP_USER`, `SMTP_PASS` | With `SMTP_HOST` | Mailbox login |
| `SMTP_FROM` | Optional (defaults to `noreply@ntulifoundation.org`) | Sender address |
| `SITE_URL` | Production required | Origin used in invitation/reset email links. Until cutover the `*.vercel.app` address, then `https://www.ntulifoundation.org`. Previews fall back to `VERCEL_URL` |

`src/lib/env.ts` (`missingProductionEnv`) lists what Vercel needs: always `DATABASE_URL`, `PAYLOAD_SECRET` (32+ characters) and `BLOB_READ_WRITE_TOKEN`; in production also `SITE_URL` and `SMTP_HOST`.

**Search and drafts:** `src/app/robots.ts` (rules in `robotsRules`, `src/lib/content/seo.ts`) blocks all crawling unless the deployment is Vercel production **and** `SITE_URL` equals the real origin, or it is a local run (then `/admin`, `/api` and `/preview` are disallowed, with `/api/media/file/` allowed back so locally served share images stay fetchable). It is built at build time, so an Instant Rollback to a pre-cutover deployment brings back `Disallow: /`; the sitemap is `src/app/(site)/sitemap.ts` (served at `/sitemap.xml`). Draft preview is the admin's Preview button, which goes through `src/app/(site)/preview/route.ts`.
