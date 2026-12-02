"use client";
// Payload's own sidebar wrapper behaviour, kept: the `.nav` element and its
// open/animate/hydrated modifier classes drive the page grid, the mobile
// overlay and the open/close animation (all in Payload's CSS), and `inert`
// takes a closed sidebar out of the tab order. Only the contents are ours.
import type { ReactNode } from "react";
import { useNav } from "@payloadcms/ui";

export default function NavShell({ children }: { children: ReactNode }) {
  const { hydrated, navOpen, navRef, shouldAnimate } = useNav();
  const cls = ["nav", "ntuli-nav", navOpen && "nav--nav-open", shouldAnimate && "nav--nav-animate", hydrated && "nav--nav-hydrated"]
    .filter(Boolean)
    .join(" ");
  return (
    <aside className={cls} inert={!navOpen ? true : undefined}>
      <div className="nav__scroll" ref={navRef}>
        {children}
      </div>
    </aside>
  );
}
