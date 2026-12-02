"use client";
// The link list, client-side only so it can mark the current page.
// aria-current="page" carries "you are here" for screen readers; the ochre
// bar is decoration on top of a background change, so colour isn't the only
// signal (WCAG 1.4.1).
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type NavItem = { href: string; label: string; icon: ReactNode; count?: number; exact?: boolean };
export type NavSection = { heading?: string; items: NavItem[] };

export default function NavLinks({ sections }: { sections: NavSection[] }) {
  const pathname = usePathname() ?? "";
  const isActive = (i: NavItem) => (i.exact ? pathname === i.href : pathname === i.href || pathname.startsWith(`${i.href}/`));

  return (
    <div className="tw:space-y-6">
      {sections.map((s, n) => (
        <div key={s.heading ?? n}>
          {s.heading && (
            <h2 className="tw:mb-2 tw:px-3 tw:text-[12px] tw:font-semibold tw:uppercase tw:tracking-[0.08em] tw:text-ink-3">{s.heading}</h2>
          )}
          <ul className="tw:space-y-0.5">
            {s.items.map((i) => {
              const active = isActive(i);
              return (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "tw:relative tw:flex tw:h-9 tw:items-center tw:gap-3 tw:rounded-md tw:px-3 tw:text-[15px] tw:text-ink-2 tw:transition-colors",
                      "tw:hover:bg-well tw:hover:text-ink",
                      "tw:[&_svg]:size-[18px] tw:[&_svg]:shrink-0 tw:[&_svg]:stroke-[1.75]",
                      active &&
                        "tw:bg-well tw:font-medium tw:text-ink tw:before:absolute tw:before:inset-y-2 tw:before:left-0 tw:before:w-[3px] tw:before:rounded-r-[3px] tw:before:bg-ochre",
                    )}
                  >
                    {i.icon}
                    <span className="tw:truncate">{i.label}</span>
                    {typeof i.count === "number" && (
                      <span className="tw:ml-auto tw:text-[13px] tw:lining-nums tw:tabular-nums tw:text-ink-3">
                        {i.count}
                        <span className="tw:sr-only"> items</span>
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
