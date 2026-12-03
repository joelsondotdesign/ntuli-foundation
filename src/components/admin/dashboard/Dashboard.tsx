// The admin home ("Your site"): the public site, section by section, in the
// order the home page shows it — what is live there now, what is still a
// draft, and the switch that shows or hides each home-page section.
//
// Server component, replacing Payload's collection-card dashboard
// (admin.components.views.dashboard). Reads with the signed-in person's own
// access, so it can never show them something they couldn't open.
import type { AdminViewServerProps } from "payload";
import type { Archive, Event, Media, News, Team } from "@/payload-types";
import Link from "next/link";
import { CalendarPlus, EyeOff, ExternalLink, FileText, ImageIcon, Plus } from "lucide-react";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import SectionSwitch from "./SectionSwitch";
import { hasPublishedVersion } from "../hasPublishedVersion";
import { PUBLISH_STATE_LABEL, publishState, type PublishState } from "@/lib/publishState";

const TZ = "Africa/Johannesburg";
// The site's own month abbreviations ("Sep", not the "Sept" newer ICU
// data gives en-GB), so dates read the same here as on the site.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const parts = (iso: string) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "numeric", year: "numeric", timeZone: TZ })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  );
  return { day: p.day, month: MONTHS[Number(p.month) - 1], year: p.year };
};
const fmtDate = (iso?: string | null) => {
  if (!iso) return "";
  const { day, month, year } = parts(iso);
  return `${Number(day)} ${month} ${year}`;
};
const CATEGORY: Record<string, string> = {
  book: "Book",
  exhibition: "Exhibition",
  opinion: "Opinion",
  interview: "Interview",
  announcement: "Announcement",
};
const media = (m: unknown) => (m && typeof m === "object" ? (m as Media) : null);
const host = (url?: string | null) => {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, "") : "";
  } catch {
    return "";
  }
};

export default async function Dashboard({ initPageResult }: AdminViewServerProps) {
  const { req } = initPageResult;
  const { payload, user } = req;
  const admin = payload.config.routes.admin;
  const asUser = { req, overrideAccess: false, user } as const;
  const now = new Date().toISOString();

  const [settings, published, recent, upcoming, archiveRecent, videos, writing, team] = await Promise.all([
    payload.findGlobal({ slug: "site-settings", ...asUser }),
    payload.find({ collection: "news", where: { _status: { equals: "published" } }, sort: "-date", limit: 3, depth: 0, ...asUser }),
    payload.find({ collection: "news", draft: true, sort: "-date", limit: 5, depth: 1, ...asUser }),
    payload.find({ collection: "events", draft: true, where: { startDate: { greater_than_equal: now } }, sort: "startDate", limit: 3, depth: 0, ...asUser }),
    payload.find({ collection: "archive", draft: true, sort: "-updatedAt", limit: 4, depth: 1, ...asUser }),
    payload.count({ collection: "archive", where: { type: { equals: "video" } }, ...asUser }),
    payload.count({ collection: "archive", where: { type: { equals: "writing" } }, ...asUser }),
    payload.find({ collection: "team", draft: true, sort: "_order", limit: 50, depth: 1, ...asUser }),
  ]);

  const homeIds = published.docs.map((d) => d.id);
  // Which rows (newest save is a draft) already have a live version, so
  // "Draft" and "On the site · unpublished changes" can be told apart.
  const stateOf = async (collection: "news" | "events" | "archive" | "team", d: { id: number | string; _status?: "draft" | "published" | null }): Promise<PublishState> =>
    publishState(d._status, d._status === "draft" && (await hasPublishedVersion(payload, collection, d.id)));
  const newsStates = await Promise.all((recent.docs as News[]).map((d) => stateOf("news", d)));
  const eventStates = await Promise.all((upcoming.docs as Event[]).map((d) => stateOf("events", d)));
  const archiveStates = await Promise.all((archiveRecent.docs as Archive[]).map((d) => stateOf("archive", d)));
  const teamStates = await Promise.all((team.docs as Team[]).map((d) => stateOf("team", d)));
  const teamState = new Map((team.docs as Team[]).map((d, i) => [d.id, teamStates[i]]));
  const stateBadge = (state: PublishState) => <Badge variant={state === "draft" ? "draft" : "live"}>{PUBLISH_STATE_LABEL[state]}</Badge>;
  const newsBadge = (d: News, state: PublishState) => {
    if (state !== "live") return stateBadge(state);
    if (d.id === homeIds[0]) return <Badge variant="live">Featured</Badge>;
    if (homeIds.includes(d.id)) return <Badge variant="live">On the home page</Badge>;
    return <Badge variant="live">On the site</Badge>;
  };

  const showNews = settings.showHomeNews !== false;
  const showEvents = settings.showHomeEvents === true;

  return (
    <div className="ntuli-ui tw:px-[var(--gutter-h)] tw:py-8">
      <div className="tw:max-w-[1180px]">
        <header className="tw:flex tw:flex-wrap tw:items-end tw:justify-between tw:gap-6">
          <div>
            <h1 className="tw:text-[28px] tw:leading-tight tw:font-semibold tw:tracking-[-0.01em]">Your site</h1>
            <p className="tw:mt-1 tw:text-[16px] tw:text-ink-2">
              What visitors see on ntulifoundation.org, in the order the home page shows it.
            </p>
          </div>
          <div className="tw:flex tw:gap-2">
            <Button variant="outline" asChild>
              <a href="/" target="_blank" rel="noopener">
                <ExternalLink aria-hidden />
                View the website<span className="tw:sr-only"> (opens in a new tab)</span>
              </a>
            </Button>
            <Button asChild>
              <Link href={`${admin}/collections/news/create`}>
                <Plus aria-hidden />
                Add a news story
              </Link>
            </Button>
          </div>
        </header>

        <div className="tw:mt-8 tw:grid tw:gap-6 tw:xl:grid-cols-12">
          {/* ── Section 1: From the threshold ─────────────────────────── */}
          <section aria-labelledby="dash-news" className="tw:flex tw:flex-col tw:rounded-xl tw:border tw:bg-card tw:shadow-xs tw:xl:col-span-7">
            <SectionHead
              eyebrow="Home page · section 1"
              id="dash-news"
              title="From the threshold"
              help="Latest news. The newest three published stories show on the home page; the newest is featured on the News page."
              action={<SectionSwitch field="showHomeNews" section="From the threshold" initial={showNews} />}
            />
            {!showNews && <HiddenNote>Visitors can’t see this section. Turn the switch on to show it on the home page.</HiddenNote>}
            {recent.docs.length === 0 ? (
              <Empty>No news stories yet. Add the first one and it will appear here, and on the site once you publish it.</Empty>
            ) : (
              <ul className="tw:flex-1 tw:divide-y tw:divide-rule">
                {(recent.docs as News[]).map((d, i) => {
                  const img = media(d.image);
                  const thumb = img?.sizes?.thumb?.url || img?.url;
                  return (
                    <li key={d.id}>
                      <Link
                        href={`${admin}/collections/news/${d.id}`}
                        className="tw:flex tw:items-center tw:gap-4 tw:px-6 tw:py-3.5 tw:hover:bg-well/70 tw:focus-visible:bg-well/70"
                      >
                        {thumb ? (
                          <img src={thumb} alt="" className="tw:h-11 tw:w-16 tw:shrink-0 tw:rounded-sm tw:object-cover" />
                        ) : (
                          <span aria-hidden className="tw:grid tw:h-11 tw:w-16 tw:shrink-0 tw:place-items-center tw:rounded-sm tw:bg-well tw:text-ink-3">
                            <ImageIcon className="tw:size-4" />
                          </span>
                        )}
                        <span className="tw:min-w-0 tw:flex-1">
                          <span className="tw:block tw:truncate tw:text-[15px] tw:font-medium">{d.title}</span>
                          <span className="tw:mt-0.5 tw:block tw:truncate tw:text-[13px] tw:text-ink-3">
                            {[fmtDate(d.date), CATEGORY[d.category] ?? d.category, d.storyType === "link" ? `Links to ${host(d.linkUrl) || "another site"}` : "Article on this site"]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                        {newsBadge(d, newsStates[i])}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            <SectionFoot
              all={{ href: `${admin}/collections/news`, label: "All news stories" }}
              add={{ href: `${admin}/collections/news/create`, label: "Add a story", icon: <Plus aria-hidden /> }}
            />
          </section>

          {/* ── Section 2: Upcoming events ────────────────────────────── */}
          <section aria-labelledby="dash-events" className="tw:flex tw:flex-col tw:rounded-xl tw:border tw:bg-card tw:shadow-xs tw:xl:col-span-5">
            <SectionHead
              eyebrow="Home page · section 2"
              id="dash-events"
              title="Upcoming events"
              help="Past events drop off by themselves."
              action={<SectionSwitch field="showHomeEvents" section="Upcoming events" initial={showEvents} />}
            />
            {!showEvents && <HiddenNote>Visitors can’t see this section. Turn the switch on to show it on the home page.</HiddenNote>}
            {upcoming.docs.length === 0 ? (
              <Empty>
                No upcoming events.{showEvents && " With nothing to show, the section stays hidden on the site."}
              </Empty>
            ) : (
              <ul className="tw:flex-1 tw:px-6 tw:py-2">
                {(upcoming.docs as Event[]).map((e, i) => {
                  const { day, month: mon } = parts(e.startDate);
                  return (
                    <li key={e.id} className={i ? "tw:border-t" : undefined}>
                      <Link href={`${admin}/collections/events/${e.id}`} className="tw:flex tw:items-center tw:gap-4 tw:py-3 tw:hover:opacity-80">
                        <span aria-hidden className="tw:w-12 tw:shrink-0 tw:text-center tw:leading-none tw:lining-nums tw:tabular-nums">
                          <span className="tw:block tw:text-[22px] tw:font-semibold">{day}</span>
                          <span className="tw:mt-1 tw:block tw:text-[12px] tw:tracking-[0.06em] tw:text-ink-3 tw:uppercase">{mon}</span>
                        </span>
                        <span className="tw:min-w-0 tw:flex-1">
                          <span className="tw:line-clamp-2 tw:block tw:text-[15px] tw:leading-snug tw:font-medium">{e.title}</span>
                          <span className="tw:mt-0.5 tw:block tw:truncate tw:text-[13px] tw:text-ink-3">
                            {fmtDate(e.startDate)}
                            {e.location ? ` · ${e.location}` : ""}
                          </span>
                        </span>
                        {eventStates[i] !== "live" ? (
                          stateBadge(eventStates[i])
                        ) : (
                          e.actionType !== "none" && e.actionLabel && <Badge variant="outline">{e.actionLabel}</Badge>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            <SectionFoot
              all={{ href: `${admin}/collections/events`, label: "All events" }}
              add={{ href: `${admin}/collections/events/create`, label: "Add an event", icon: <CalendarPlus aria-hidden /> }}
            />
          </section>

          {/* ── The Archive page ──────────────────────────────────────── */}
          <section aria-labelledby="dash-archive" className="tw:rounded-xl tw:border tw:bg-card tw:shadow-xs tw:xl:col-span-12">
            <SectionHead
              eyebrow="Archive page"
              id="dash-archive"
              title="Archive"
              help={`${videos.totalDocs} ${videos.totalDocs === 1 ? "video" : "videos"} and ${writing.totalDocs} ${writing.totalDocs === 1 ? "piece" : "pieces"} of writing. Paste a YouTube link and the thumbnail fills itself in.`}
              action={
                <Button variant="outline" size="sm" asChild>
                  <Link href={`${admin}/collections/archive/create`}>
                    <Plus aria-hidden />
                    Add to the archive
                  </Link>
                </Button>
              }
            />
            {archiveRecent.docs.length === 0 ? (
              <Empty>The archive is empty. Videos and writing you add will appear here.</Empty>
            ) : (
              <ul className="tw:grid tw:gap-5 tw:p-6 tw:sm:grid-cols-2 tw:lg:grid-cols-4">
                {(archiveRecent.docs as Archive[]).map((a, i) => {
                  const img = media(a.image);
                  const src = img?.sizes?.card?.url || img?.url || a.thumbnailUrl;
                  return (
                    <li key={a.id}>
                      <Link href={`${admin}/collections/archive/${a.id}`} className="tw:group tw:block">
                        {src ? (
                          <img src={src} alt="" className="tw:aspect-video tw:w-full tw:rounded-md tw:object-cover tw:ring-1 tw:ring-rule" />
                        ) : (
                          <span aria-hidden className="tw:grid tw:aspect-video tw:w-full tw:place-items-center tw:rounded-md tw:bg-well tw:text-ink-3">
                            <FileText className="tw:size-5" />
                          </span>
                        )}
                        <span className="tw:mt-2 tw:block tw:text-[14px] tw:leading-snug tw:font-medium tw:group-hover:underline">{a.title}</span>
                        <span className="tw:block tw:text-[13px] tw:text-ink-3">
                          {a.type === "video" ? "Video" : "Writing"}
                          {archiveStates[i] !== "live" ? ` · ${PUBLISH_STATE_LABEL[archiveStates[i]]}` : ""}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="tw:border-t tw:px-6 tw:py-3.5">
              <Link href={`${admin}/collections/archive`} className="tw:text-[14px] tw:font-medium tw:text-ochre-ink tw:underline tw:decoration-ochre-ink/35 tw:underline-offset-[3px] tw:hover:decoration-current">
                The whole archive
              </Link>
            </div>
          </section>

          {/* ── The Our team page ─────────────────────────────────────── */}
          <section aria-labelledby="dash-team" className="tw:rounded-xl tw:border tw:bg-card tw:shadow-xs tw:xl:col-span-12">
            <SectionHead
              eyebrow="Our team page"
              id="dash-team"
              title="Our team"
              help={teamHelp(team.docs as Team[])}
              action={
                <Button variant="outline" size="sm" asChild>
                  <Link href={`${admin}/collections/team/create`}>
                    <Plus aria-hidden />
                    Add a person
                  </Link>
                </Button>
              }
            />
            {team.docs.length === 0 ? (
              <Empty>No one on the team page yet. People you add appear here, in the order the page shows them.</Empty>
            ) : (
              <div className="tw:grid tw:gap-6 tw:p-6 tw:lg:grid-cols-2">
                {(["founders", "team"] as const).map((g) => {
                  const people = (team.docs as Team[]).filter((t) => t.group === g);
                  return (
                    <div key={g}>
                      <h3 className="tw:text-[13px] tw:font-semibold tw:tracking-[0.06em] tw:text-ink-3 tw:uppercase">
                        {g === "founders" ? "The founders" : "The team"}
                      </h3>
                      {people.length === 0 ? (
                        <p className="tw:mt-2 tw:text-[14px] tw:text-ink-3">Nobody yet, so this section is hidden on the page.</p>
                      ) : (
                        <ul className="tw:mt-2 tw:divide-y tw:divide-rule">
                          {people.map((t) => {
                            const img = media(t.photo);
                            const src = img?.sizes?.thumb?.url || img?.url;
                            return (
                              <li key={t.id}>
                                <Link href={`${admin}/collections/team/${t.id}`} className="tw:flex tw:items-center tw:gap-3 tw:py-2.5 tw:hover:opacity-80">
                                  {src ? (
                                    <img src={src} alt="" className="tw:size-10 tw:shrink-0 tw:rounded-full tw:object-cover" />
                                  ) : (
                                    <span aria-hidden className="tw:size-10 tw:shrink-0 tw:rounded-full tw:bg-well" />
                                  )}
                                  <span className="tw:min-w-0 tw:flex-1">
                                    <span className="tw:block tw:truncate tw:text-[15px] tw:font-medium">{t.name}</span>
                                    <span className="tw:block tw:truncate tw:text-[13px] tw:text-ink-3">{t.role}</span>
                                  </span>
                                  {teamState.get(t.id) !== "live" && stateBadge(teamState.get(t.id) ?? "draft")}
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <div className="tw:border-t tw:px-6 tw:py-3.5">
              <Link href={`${admin}/collections/team`} className="tw:text-[14px] tw:font-medium tw:text-ochre-ink tw:underline tw:decoration-ochre-ink/35 tw:underline-offset-[3px] tw:hover:decoration-current">
                Everyone, and the order they appear in
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function SectionHead(props: { eyebrow: string; id: string; title: string; help: string; action?: React.ReactNode }) {
  return (
    <div className="tw:flex tw:flex-wrap tw:items-start tw:justify-between tw:gap-4 tw:border-b tw:px-6 tw:pt-5 tw:pb-4">
      <div className="tw:min-w-0 tw:flex-1 tw:basis-80">
        <p className="tw:text-[12px] tw:font-semibold tw:tracking-[0.08em] tw:text-ink-3 tw:uppercase">{props.eyebrow}</p>
        <h2 id={props.id} className="tw:mt-1 tw:text-[19px] tw:font-semibold">
          {props.title}
        </h2>
        <p className="tw:mt-0.5 tw:text-[13px] tw:text-ink-3">{props.help}</p>
      </div>
      {props.action && <div className="tw:shrink-0 tw:pt-1">{props.action}</div>}
    </div>
  );
}

function SectionFoot({ all, add }: { all: { href: string; label: string }; add: { href: string; label: string; icon: React.ReactNode } }) {
  return (
    <div className="tw:mt-auto tw:flex tw:items-center tw:justify-between tw:border-t tw:px-6 tw:py-3">
      <Link href={all.href} className="tw:text-[14px] tw:font-medium tw:text-ochre-ink tw:underline tw:decoration-ochre-ink/35 tw:underline-offset-[3px] tw:hover:decoration-current">
        {all.label}
      </Link>
      <Button variant="ghost" size="sm" asChild>
        <Link href={add.href}>
          {add.icon}
          {add.label}
        </Link>
      </Button>
    </div>
  );
}

function teamHelp(people: Team[]) {
  const f = people.filter((p) => p.group === "founders").length;
  const t = people.length - f;
  return `${f} ${f === 1 ? "founder" : "founders"} and ${t} ${t === 1 ? "team member" : "team members"}. Drag them into order on the full list.`;
}

function HiddenNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="tw:mx-6 tw:mt-4 tw:flex tw:gap-2.5 tw:rounded-md tw:bg-ochre-tint tw:px-3.5 tw:py-2.5 tw:text-[14px] tw:text-ink-2">
      <EyeOff aria-hidden className="tw:mt-0.5 tw:size-4 tw:shrink-0 tw:text-ochre-ink" />
      {children}
    </p>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="tw:flex-1 tw:px-6 tw:py-8 tw:text-[14px] tw:text-ink-3">{children}</p>;
}
