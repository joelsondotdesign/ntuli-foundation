// Wraps every admin page, login included. Three jobs:
//
//  - Load admin.css (Tailwind + shadcn tokens for our components). Importing
//    it here rather than from Payload's generated (payload)/layout.tsx keeps
//    that file untouched — Payload marks it "may be rewritten at any time".
//  - Load the site's FreightSans from the same Adobe Fonts kit the public site
//    uses. React 19 hoists a <link rel="stylesheet" precedence> into <head> and
//    de-duplicates it. If the kit is unreachable (or a new domain hasn't been
//    allow-listed in Adobe Fonts yet), the font stack in custom.scss falls back
//    to the self-hosted Alegreya Sans.
//  - Mount AccessibilityPatches, which fills the accessible-name gaps in
//    Payload's own components (see that file).
import type { ReactNode } from "react";
import AccessibilityPatches from "./AccessibilityPatches";
import "./admin.css";

export default function Providers({ children }: { children: ReactNode }) {
  return (
    <>
      <link rel="preconnect" href="https://use.typekit.net" crossOrigin="" />
      <link rel="stylesheet" href="https://use.typekit.net/kew7yxz.css" precedence="default" />
      <AccessibilityPatches />
      {children}
    </>
  );
}
