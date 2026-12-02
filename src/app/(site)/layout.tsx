import type { Metadata } from "next";
import { SITE, SITE_OPENGRAPH_DEFAULTS, SITE_TWITTER_DEFAULTS } from "@/lib/site";

const THEME_SCRIPT = `try{var t=localStorage.getItem("ntuli-theme");if(t==="dark"||(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.setAttribute("data-theme","dark");}catch(e){}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE.origin),
  robots: { index: true, follow: true, "max-image-preview": "large" },
  authors: [{ name: SITE.name }],
  icons: {
    icon: "/assets/img/favicon.png",
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
  openGraph: SITE_OPENGRAPH_DEFAULTS,
  twitter: SITE_TWITTER_DEFAULTS,
};

// Events that pass and the footer year change with time, not with a publish,
// so refresh the site hourly even when nobody edits anything.
export const revalidate = 3600;

export const viewport = { themeColor: "#2B2926" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-ZA" className="loading" data-scroll-behavior="smooth">
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link rel="preconnect" href="https://use.typekit.net" crossOrigin="" />
        <link rel="preconnect" href="https://p.typekit.net" crossOrigin="" />
        <link rel="stylesheet" href="https://use.typekit.net/kew7yxz.css" />
        <link rel="stylesheet" href="/assets/css/fonts.css" />
        <link rel="stylesheet" href="/assets/css/main.css" />
        <link rel="stylesheet" href="/assets/css/theme-fixes.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
