/**
 * One-off, idempotent migration: fills the CMS with the content the site
 * showed before Phase 3 (commit ffbd528). Run with:
 *
 *   npx payload run scripts/migrate-content.ts
 *
 * This is a ONE-TIME migration. Each item is found by its natural key
 * (news/events/archive `title`, team `name`, media stored filename); if it
 * already exists it is left exactly as it is. It never changes existing
 * content, so it is safe to re-run, but it will not refresh anything.
 * Every write passes `disableRevalidate` because the revalidation hooks
 * cannot run outside Next.
 */
import path from "path";
import { getPayload, type Payload } from "payload";
import config from "../payload.config";

const context = { disableRevalidate: true };
const IMG = path.resolve("public/assets/img");
const created: Record<string, number> = {};
const skipped: Record<string, number> = {};
const bump = (m: Record<string, number>, k: string) => (m[k] = (m[k] ?? 0) + 1);
let inFlight = "starting";

type Status = "published" | "draft";

async function ensureMedia(payload: Payload, file: string, alt: string): Promise<number | string> {
  const base = file.replace(/\.[^.]+$/, "");
  inFlight = `media "${base}.webp"`;
  const found = await payload.find({
    collection: "media",
    where: { filename: { equals: `${base}.webp` } },
    limit: 1,
    depth: 0,
    pagination: false,
  });
  if (found.docs[0]) {
    console.log(`skipped media "${base}.webp" (already exists)`);
    bump(skipped, "media");
    return found.docs[0].id;
  }
  const doc = await payload.create({
    collection: "media",
    data: { alt },
    filePath: path.join(IMG, file),
    context,
  });
  bump(created, "media");
  console.log(`created media "${doc.filename}"`);
  if (doc.filename !== `${base}.webp`) console.log(`  note: ${file} stored as ${doc.filename}`);
  return doc.id;
}

/** Create by natural key; an existing item is never touched. Drafts use `draft: true`. */
async function upsert(
  payload: Payload,
  collection: "news" | "events" | "archive" | "team",
  key: "title" | "name",
  value: string,
  data: Record<string, unknown>,
  status: Status,
) {
  inFlight = `${collection} "${value}"`;
  const existing = await payload.find({
    collection,
    where: { [key]: { equals: value } },
    limit: 1,
    depth: 0,
    pagination: false,
    draft: true,
  });
  inFlight = `${collection} "${value}"`;
  if (existing.docs[0]) {
    console.log(`skipped ${collection} "${value}" (already exists)`);
    bump(skipped, collection);
    return;
  }
  await payload.create({
    collection,
    data: { ...data, _status: status } as never,
    draft: status === "draft",
    context,
  } as never);
  console.log(`created ${collection} "${value}"`);
  bump(created, collection);
}

/** Lexical rich text: one paragraph per string. */
function lexical(paragraphs: string[]) {
  return {
    root: {
      type: "root",
      format: "",
      indent: 0,
      version: 1,
      direction: "ltr",
      children: paragraphs.map((text) => ({
        type: "paragraph",
        format: "",
        indent: 0,
        version: 1,
        direction: "ltr",
        textFormat: 0,
        children: [{ type: "text", text, format: 0, detail: 0, mode: "normal", style: "", version: 1 }],
      })),
    },
  };
}

async function main() {
  const payload = await getPayload({ config });

  // --- News (newest first on the site; ordered by date, not creation) ---
  const news = [
    {
      title: "Palestine in My Heart: a new poetry collection by Pitika Ntuli",
      date: "2026-04-30T10:00:00.000Z",
      category: "book",
      file: "news-book.jpg",
      alt: "Palestine in My Heart — book cover",
      summary:
        "A new poetry collection from sculptor-poet Pitika Ntuli, blending lyrical empathy and satire in solidarity with Palestine — illustrated with his own sculptures. Published by Botsotso.",
      linkUrl: "https://www.amazon.fr/-/en/Pitika-Ntuli/dp/0639878504",
      linkLabel: "View the book",
      creditLine: "2026 · Poetry collection · Botsotso",
    },
    {
      title: "Junkyard Dogs: Pitika Ntuli and Willie Bester turn waste into witness",
      date: "2026-04-26T10:00:00.000Z",
      category: "exhibition",
      file: "news-junkyard.webp",
      alt: "Junkyard Dogs — sculpture from the exhibition",
      summary: "Pitika Ntuli and Willie Bester reassemble industrial waste into fierce, unflinching sculpture.",
      linkUrl: "https://themelrosegallery.com/viewing-room/49-junkyard-dogs-with-pitika-ntuli-and-willie-bester/",
      linkLabel: "Enter the viewing room",
      creditLine: "2026 · Exhibition · The Melrose Gallery",
    },
    {
      title: "Freedom Charter at 70: Prof Pitika Ntuli says its value has been lost",
      date: "2026-04-20T10:00:00.000Z",
      category: "opinion",
      file: "news-freedom.jpg",
      alt: "Prof Pitika Ntuli speaking on the Freedom Charter",
      summary:
        "Prof Ntuli reflects on seventy years of the Freedom Charter, and on the distance between the promise and the country that followed.",
      linkUrl:
        "http://web.sabc.co.za/sabc/home/channelafrica/news/details?id=753e6f0e-8657-4dfc-afcf-3ad3aaf99c82&title=SA%20has%20betrayed%20Freedom%20Charter:%20Professor%20%C2%A0",
      linkLabel: "Read the interview",
      creditLine: "2026 · Opinion · SABC Channel Africa",
    },
  ];
  for (const { file, alt, ...n } of news) {
    const image = await ensureMedia(payload, file, alt);
    await upsert(payload, "news", "title", n.title, { ...n, image, storyType: "link", alsoInArchive: true }, "published");
  }

  // --- Events (SAST = UTC+2) ---
  const events = [
    {
      title: "Studio walkthrough: the great hall of making",
      startDate: "2026-08-15T08:00:00.000Z",
      location: "146 10th Road, Kew, Johannesburg",
      actionType: "button",
      actionLabel: "Book a place",
      actionUrl: "mailto:info@ntulifoundation.org?subject=Studio%20walkthrough%20booking",
    },
    {
      title: "School art lab: hands in the material",
      startDate: "2026-09-11T22:00:00.000Z",
      location: "The teaching floor, Kew · Schools programme",
      actionType: "label",
      actionLabel: "By invitation",
    },
    {
      title: "Archival training: preserving a community collection",
      startDate: "2026-10-02T22:00:00.000Z",
      location: "The archive room, Kew · Applications open",
      actionType: "button",
      actionLabel: "Apply",
      actionUrl: "mailto:info@ntulifoundation.org?subject=Archival%20training%20application",
    },
  ];
  for (const e of events) await upsert(payload, "events", "title", e.title, e, "published");

  // --- Archive videos (the writing cards come from News flagged "also in the Archive") ---
  const videos: { title: string; creditLine: string; youtubeUrl: string; body: string[]; status: Status }[] = [
    {
      title: "Eating my Art",
      creditLine: "Documentary · HISTORY AFRICA",
      youtubeUrl: "https://www.youtube.com/watch?v=EQwz7M7ZlqM&t=44s",
      body: [
        "Prof Pitika Ntuli on a practice where nothing is wasted and everything is transformed: bone, the material of memory, carved into works that feed the spirit.",
      ],
      status: "published",
    },
    {
      title: "Never lose the child inside you",
      creditLine: "Conversation · Sir Max Network",
      youtubeUrl: "https://www.youtube.com/watch?v=rj-FctAmgjk",
      body: ["Prof Ntuli on play, curiosity and the child's eye as the wellspring of a lifetime of making."],
      // Its YouTube video no longer exists (oEmbed 404, checked 2026-12-02).
      status: "draft",
    },
    {
      title: "Resurrecting memory through sculpture",
      creditLine: "Podcast, episode 24 · Sir Max Network",
      youtubeUrl: "https://www.youtube.com/watch?v=-F5ePSm3HHc",
      body: [
        "A long-form conversation with Prof Pitika Ntuli on sculpture as an act of re-membering: recovering what history scattered and giving it form again.",
      ],
      status: "published",
    },
    {
      title: "Pitika Ntuli: sculptor, poet and former freedom fighter",
      creditLine: "Interview · eNCA",
      youtubeUrl: "https://www.youtube.com/watch?v=r_zSByDvknI",
      body: [
        "eNCA profiles Prof Ntuli across the three lives he has lived at once: the sculptor, the poet, and the freedom fighter in exile.",
      ],
      status: "published",
    },
  ];
  for (const { body, status, ...v } of videos) {
    await upsert(payload, "archive", "title", v.title, { ...v, type: "video", description: lexical(body) }, status);
  }

  // --- Team, in page order (the `orderable` order is assigned at creation) ---
  const team = [
    {
      name: "Professor Pitika Ntuli",
      role: "Founder & Director",
      group: "founders",
      file: "founder-pitika-grinder.webp",
      alt: "Professor Pitika Ntuli at work with an angle grinder, sparks flying",
      bio: "An internationally acclaimed South African sculptor, poet, philosopher, and educator whose practice explores African spirituality, identity, and the enduring legacy of colonialism. Working across bone, bronze, metal, stone, and wood, he is the intellectual anchor of the Foundation, guiding its work through the philosophy of UBuSuSu.",
    },
    {
      name: "Antoinette Ntuli",
      role: "Founder & Director",
      group: "founders",
      file: "founder-antoinette@2x.webp",
      alt: "Antoinette Ntuli speaking at a book event",
      bio: "A writer, poet, and cultural producer whose forty-year collaboration with Professor Ntuli has shaped their shared artistic, intellectual, and spiritual journey. A committed social justice practitioner, she serves as custodian of the Foundation’s living archive, transmitting knowledge across generations.",
    },
    {
      name: "Ruzy Rusike",
      role: "Executive Director",
      group: "team",
      file: "team-ruzy-photo.png",
      alt: "Ruzy Rusike",
      bio: "A curator, researcher, and arts leader engaging African modernism, heritage, and museum futures, and Director of the Southern African Foundation for Contemporary Art.",
    },
    {
      name: "Viwe Mgedezi",
      role: "Director",
      group: "team",
      file: "team-viwe-photo.png",
      alt: "Viwe Mgedezi",
      bio: "A knowledge management executive and researcher interrogating Western-oriented knowledge frameworks: recovering what risks being lost between generations.",
    },
  ];
  for (const { file, alt, ...p } of team) {
    const photo = await ensureMedia(payload, file, alt);
    await upsert(payload, "team", "name", p.name, { ...p, photo }, "published");
  }

  // --- Site settings: fill social links only where blank ---
  const settings = await payload.findGlobal({ slug: "site-settings", depth: 0 });
  const social = {
    x: "https://x.com/ntulifdn",
    instagram: "https://www.instagram.com/ntuli_foundation",
    youtube: "https://www.youtube.com/@ntulifoundation",
  } as const;
  const blanks = Object.fromEntries(
    Object.entries(social).filter(([k]) => !String((settings as unknown as Record<string, unknown>)[k] ?? "").trim()),
  );
  for (const k of Object.keys(social)) {
    if (!(k in blanks)) console.log(`kept site-settings.${k}`);
  }
  if (Object.keys(blanks).length) {
    inFlight = "site-settings";
    await payload.updateGlobal({ slug: "site-settings", data: blanks, context });
    for (const k of Object.keys(blanks)) console.log(`filled site-settings.${k}`);
  }

  // --- Report ---
  console.log("created:", JSON.stringify(created));
  console.log("skipped:", JSON.stringify(skipped));
  const totals: Record<string, number> = {};
  for (const c of ["news", "events", "archive", "team", "media"] as const) {
    totals[c] = (await payload.count({ collection: c })).totalDocs;
  }
  console.log("totals:", JSON.stringify(totals));
}

await main().catch((err) => {
  console.error(`Migration failed while handling ${inFlight}:`, err);
  process.exit(1);
});
process.exit(0);
