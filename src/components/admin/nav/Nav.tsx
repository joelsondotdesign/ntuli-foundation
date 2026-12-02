// The admin sidebar (admin.components.Nav). Server component: gathers what
// the signed-in person may see and the item counts, then hands plain data to
// the client pieces. "People with access" only appears for Admins — Payload's
// visibleEntities already drops collections whose admin.hidden says so.
import type { CollectionSlug, GlobalSlug, ServerProps } from "payload";
import { Contact, ExternalLink, House, Images, LibraryBig, LogOut, Newspaper, CalendarDays, SlidersHorizontal, Users } from "lucide-react";
import NavShell from "./NavShell";
import NavLinks, { type NavSection } from "./NavLinks";

const COUNTED = ["news", "events", "archive", "team"] as const;

export default async function Nav({ payload, user, visibleEntities }: ServerProps) {
  const admin = payload.config.routes.admin;
  const sees = (slug: CollectionSlug) => visibleEntities?.collections?.includes(slug) ?? false;
  const seesGlobal = (slug: GlobalSlug) => visibleEntities?.globals?.includes(slug) ?? false;

  const counts = Object.fromEntries(
    await Promise.all(
      COUNTED.filter(sees).map(async (c) => [c, (await payload.count({ collection: c, overrideAccess: false, user })).totalDocs] as const),
    ),
  ) as Partial<Record<(typeof COUNTED)[number], number>>;

  const sections: NavSection[] = [
    { items: [{ href: admin, label: "Your site", icon: <House aria-hidden />, exact: true }] },
    {
      heading: "Publish",
      items: [
        sees("news") && { href: `${admin}/collections/news`, label: "News", icon: <Newspaper aria-hidden />, count: counts.news },
        sees("events") && { href: `${admin}/collections/events`, label: "Events", icon: <CalendarDays aria-hidden />, count: counts.events },
        sees("archive") && { href: `${admin}/collections/archive`, label: "Archive", icon: <LibraryBig aria-hidden />, count: counts.archive },
        sees("team") && { href: `${admin}/collections/team`, label: "Our team", icon: <Contact aria-hidden />, count: counts.team },
      ].filter(Boolean) as NavSection["items"],
    },
    {
      heading: "Library",
      items: sees("media") ? [{ href: `${admin}/collections/media`, label: "Images & PDFs", icon: <Images aria-hidden /> }] : [],
    },
    {
      heading: "Settings",
      items: [
        seesGlobal("site-settings") && { href: `${admin}/globals/site-settings`, label: "Site settings", icon: <SlidersHorizontal aria-hidden /> },
        sees("users") && { href: `${admin}/collections/users`, label: "People with access", icon: <Users aria-hidden /> },
      ].filter(Boolean) as NavSection["items"],
    },
  ].filter((s) => s.items.length > 0);

  const name = (user as { name?: string } | undefined)?.name || user?.email || "";
  const role = (user as { role?: string } | undefined)?.role === "admin" ? "Admin" : "Editor";
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <NavShell>
      <div className="ntuli-ui tw:flex tw:min-h-full tw:flex-col">
        {/* Same height as Payload's app header; the left inset clears
            Payload's menu button, which floats over this corner. */}
        <div className="tw:flex tw:h-[var(--app-header-height)] tw:shrink-0 tw:items-center tw:pl-[60px]">
          <img src="/assets/img/logo.png" alt="The Ntuli Foundation" className="tw:h-7 tw:w-auto" />
        </div>
        <nav aria-label="Admin" className="tw:flex-1 tw:px-3 tw:py-3">
          <NavLinks sections={sections} />
        </nav>
        <div className="tw:space-y-1 tw:border-t tw:p-3">
          <a
            href="/"
            target="_blank"
            rel="noopener"
            className="tw:flex tw:h-9 tw:items-center tw:gap-3 tw:rounded-md tw:px-3 tw:text-[15px] tw:text-ink-2 tw:hover:bg-well tw:hover:text-ink tw:[&_svg]:size-[18px] tw:[&_svg]:stroke-[1.75]"
          >
            <ExternalLink aria-hidden />
            View the website<span className="tw:sr-only"> (opens in a new tab)</span>
          </a>
          <div className="tw:flex tw:items-center tw:gap-3 tw:rounded-md tw:px-3 tw:py-2">
            <span aria-hidden className="tw:grid tw:size-8 tw:shrink-0 tw:place-items-center tw:rounded-full tw:bg-ink tw:text-[13px] tw:font-semibold tw:text-white">
              {initials}
            </span>
            <a href={`${admin}/account`} className="tw:min-w-0 tw:flex-1 tw:leading-tight tw:hover:underline">
              <span className="tw:block tw:truncate tw:text-[14px] tw:font-medium">{name}</span>
              <span className="tw:block tw:text-[13px] tw:text-ink-3">{role}</span>
            </a>
            <a
              href={`${admin}/logout`}
              className="tw:grid tw:size-9 tw:shrink-0 tw:place-items-center tw:rounded-md tw:text-ink-2 tw:hover:bg-well tw:hover:text-ink"
              aria-label="Log out"
              title="Log out"
            >
              <LogOut aria-hidden className="tw:size-[18px]" />
            </a>
          </div>
        </div>
      </div>
    </NavShell>
  );
}
