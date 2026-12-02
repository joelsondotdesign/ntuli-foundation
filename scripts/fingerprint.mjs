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
 * BASELINE — as of Phase 3 (pages wired to the CMS; Task 11).
 * This is the contract later tasks check against. If a task changes page
 * content on purpose, update these and say so; if they move unexpectedly,
 * that is a regression in visible markup.
 *
 *   /             4656422969fdd5701002260a18ff2dcd7ce7f846266e6bf51b7bddaf27405e85
 *                 (images served from the media library; hidden Upcoming events section no longer in the markup; footer year now its own text node)
 *   /what-we-do   71217dd0c2251c9dfcbdc7802aa0f0a1dd8a6016cd14f83df7e85dc0be34bec6
 *                 (footer year now its own text node; visible text, links and images otherwise identical)
 *   /our-team     12358f249a4dd19ae2b96275dab183844b6381b634386df6043d00b9a35a3e7d
 *                 (team photos now served from the media library; footer year text node)
 *   /studio       ed24e73555b6e1aad937d0cf9a9ee28b5734b422855bd07f05bd73241d8fd6c5
 *                 (footer year now its own text node; visible text, links and images otherwise identical)
 *   /news         4a620784c27a7000a3a7b01ab4a3e48e52551e17f7e61dc0658d10982b6733ec
 *                 (story images now served from the media library; footer year text node)
 *   /archive      498770741e4f034f1f8a8f835ecb90cc3a18d51d9ee6a12365a8a8cbc00a2f27
 *                 (now server-rendered from the CMS: writing cards come from News stories, the draft video is absent; images from the media library)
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
