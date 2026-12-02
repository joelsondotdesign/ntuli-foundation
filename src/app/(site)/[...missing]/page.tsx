import { notFound } from "next/navigation";

// Catches every address nothing else matches, so it gets the site's own 404
// (src/app/(site)/not-found.tsx) instead of Next's unstyled default.
//
// Needed because the app has two root layouts — (site) and (payload). With
// more than one, a route group's not-found.tsx only handles notFound() calls
// made inside that group; an address that matches no route at all never
// enters (site), so its not-found.tsx never ran. Static routes, /admin and
// /api, and files in /public all match before a catch-all does.
export default function Missing() {
  notFound();
}
