import { spawn } from "node:child_process";
import { createHash } from "node:crypto";

/*
 * Fingerprints the rendered markup of the six public routes.
 *
 * This exists because a raw md5 of the response body is NOT stable across
 * builds: `next build` embeds a fresh random build id in the RSC payload on
 * every invocation, and chunk filenames are content-hashed. Two builds of
 * byte-identical source therefore produce different md5s, which would make a
 * checksum contract fire false alarms.
 *
 * So we hash the *visible markup* instead: strip the volatile build artefacts,
 * then hash what is left. A fingerprint change now means the DOM actually
 * changed, which is the thing worth guarding.
 *
 * Note: we deliberately do NOT pin `generateBuildId` to make the raw hash
 * stable — a constant build id would break cache-busting on deploy, which is a
 * far worse trade than normalising here.
 *
 * ---------------------------------------------------------------------------
 * BASELINE — as of Phase 3 (pages wired to the CMS), established by a raw
 * normalised-HTML diff of each route against the pre-Phase-3 build (ffbd528).
 * This is the contract later tasks check against. If a task changes page
 * content on purpose, update these and say so; if they move unexpectedly,
 * that is a regression in visible markup.
 *
 *   /             41e1d5e74deb5fbb99cd41f3197b57c3edbaba407493bbaf0cd91723257b3d98
 *                 (media src paths; hidden Upcoming events section no longer in the markup; Phase 4: the Foundation's JSON-LD `sameAs` now lists the social profiles from Site settings, was `[]` — the only raw-diff line vs the previous baseline f14c6490…)
 *   /what-we-do   0999a206a4b36a4d8226694b9a1e40da4befb40b2ac1c733e64aa9e9859b5ab9
 *                 (pre-Phase-3 markup apart from the theme-fixes.css link below)
 *   /our-team     fe818909531671635cc43ec19b49eb80697f071bc2c987574a10962b0578f28c
 *                 (media src paths)
 *   /studio       3a9ca5f6a0757fbecb64e61d823d766faf3adb29328c8cc30ac0e861363e3f2e
 *                 (pre-Phase-3 markup apart from the theme-fixes.css link below)
 *   /news         e07f8ee7c1f9ba4715fa5fdaa39a5d030971bf65a3ca9851cf9aad864b4cfff9
 *                 (media src paths)
 *   /archive      73a3b75b3fd9d25590458f80aa95e655f1b709071b0efb48f233de570bc275d3
 *                 (server-rendered from the CMS: the writing cards' titles, meta and text now come from their News stories, in date order; the draft video is absent; media src paths)
 *   all pages: dark-mode text fixes moved to /assets/css/theme-fixes.css (main.css unchanged) — the only raw-diff lines vs f3984718…, da68ac2a…, b63b2f69…, b1bad6dd…, 5269eaa3…, 2a57c3d8… are its added <link rel="stylesheet"> (plus the preload Next adds for it) and the footer Subscribe link's inline style="color:#ffffff" removed.
 *
 * Previous baseline (Payload 3.94 / Next 16.4.6 upgrade): cc50c681…, 51ab4413…,
 * 15ff140d…, fe00fa84…, eb8ce599…, 385fa538….
 *
 * Why these moved from the Task 2b baseline (0715b85f…, 1f716c62…, bbbf1558…,
 * 9f36880a…, c42b737a…, 6cb61257…) with no page source changed: Next 16.4
 * emits the two Typekit <link rel="preconnect"> tags later in <head> (after
 * <title>/<meta>, still before the Typekit stylesheet, and after the Typekit
 * preload Next already hoists to the top — so no loading effect). Verified by
 * building the pre-upgrade commit side by side: with those two tags excluded,
 * normalised markup is identical on all six routes.
 *
 * Scope caveat: this hashes rendered markup plus the two hand-authored inline
 * scripts (THEME_SCRIPT and the JSON-LD). It does NOT guard the RSC payload, so
 * a change that alters only client-component wiring and leaves the visible DOM
 * identical will not move these — the CookieNotice timer fix is one such case.
 * Verify those by behaviour (Puppeteer), not by fingerprint.
 * ---------------------------------------------------------------------------
 */

// Port 3101, not smoke's 3100, so `npm run smoke` and `npm run fingerprint`
// can run independently without fighting over the port.
const BASE = "http://localhost:3101";

const ROUTES = ["/", "/what-we-do", "/our-team", "/studio", "/news", "/archive"];

/**
 * Strip everything that varies between builds of identical source.
 */
function normalise(html) {
  let out = html;

  // 1. Strip Next's GENERATED scripts only — never "everything but an allowlist".
  //
  //    The rule is inverted deliberately. An allowlist is default-unsafe: every
  //    hand-authored script has to be remembered, and forgetting one silently
  //    drops it from the contract. That bit us once already — an earlier
  //    everything-but-ld+json rule erased the inline THEME_SCRIPT from
  //    src/app/(site)/layout.tsx, which is exactly the script whose localStorage
  //    key, if renamed, gives dark-mode users a flash of light on every reload.
  //    That regression would have moved no fingerprint at all.
  //
  //    Generated scripts carry one of two signatures, confirmed by enumerating
  //    all 30 script tags on `/`:
  //      - a `src` pointing into /_next/     (9 tags: content-hashed chunks)
  //      - a body containing `self.__next_f` (19 tags: RSC flight payload, which
  //        is where the random per-build `"b":"<id>"` lives)
  //    The remaining 2 are hand-authored and kept: THEME_SCRIPT and the JSON-LD
  //    block. Anything hand-authored added later is guarded by default.
  //
  //    Next 16.4 added a third generated signature: an inline Turbopack
  //    runtime bootstrap, `<script id="_R_">(globalThis["TURBOPACK"] ||= [])
  //    .push({"otherChunks":["static/chunks/<hash>.js", …]})`. Its chunk
  //    names are content-hashed but carry no /_next/ prefix, so step 2 below
  //    can't normalise them — left in, it would tie the fingerprint to the
  //    build rather than to the markup.
  out = out.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (match, attrs, body) => {
    const isNextChunk = /\bsrc\s*=\s*["'][^"']*\/_next\//i.test(attrs);
    const isFlightPayload = /self\.__next_f/.test(body);
    const isTurbopackRuntime = /globalThis\[["']TURBOPACK["']\]/.test(body);
    return isNextChunk || isFlightPayload || isTurbopackRuntime ? "" : match;
  });

  // 2. Content-hashed asset URLs, e.g.
  //    /_next/static/chunks/01dkdyukbdpqq.js
  //    /_next/static/chunks/turbopack-39j1p7vep75n6.js
  //    /_next/static/media/<font>.woff2
  //    These survive in <link rel="preload"> tags, which step 1 does not touch.
  //    Replacing only the URL (not the tag) keeps the tag *count* significant,
  //    so an added or removed preload still moves the fingerprint.
  out = out.replace(/\/_next\/static\/[^"'\s)>]+/g, "/_next/static/NORMALISED");

  // 3. Normalise line endings and trailing whitespace only. Internal whitespace
  //    is left alone deliberately — collapsing it could mask a real markup change.
  out = out.replace(/\r\n/g, "\n").trim();

  return out;
}

function fingerprint(html) {
  return createHash("sha256").update(normalise(html), "utf8").digest("hex");
}

const server = spawn("npx", ["next", "start", "-p", "3101"], { stdio: "ignore", detached: true });
let failed = false;

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(BASE, { redirect: "manual" });
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error("server did not start within 30s");
}

try {
  await waitForServer();

  for (const route of ROUTES) {
    const res = await fetch(BASE + route);
    if (res.status !== 200) {
      console.error(`FAIL  ${route} returned ${res.status}`);
      failed = true;
      continue;
    }
    const html = await res.text();
    console.log(`${route.padEnd(13)} ${fingerprint(html)}`);
  }
} catch (err) {
  console.error(`FAIL  ${err.message}`);
  failed = true;
} finally {
  // `next start` spawns its own worker process; killing only the `npx`
  // process it's spawned under can leave that worker holding port 3101
  // and break the *next* run. Spawned `detached`, so `server.pid` is the
  // process group leader — kill the whole group.
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {}
}

process.exit(failed ? 1 : 0);
