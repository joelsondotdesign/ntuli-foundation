import Nav from "./Nav";
import Footer from "./Footer";
import SiteScripts from "./SiteScripts";
import CookieNotice from "./CookieNotice";
import PreviewBanner from "./PreviewBanner";
import { getSettings, isPreviewing } from "@/lib/content/queries";

export default async function SiteChrome({
  variant,
  children,
}: {
  variant?: "tinted" | "bone";
  children: React.ReactNode;
}) {
  const [settings, previewing] = await Promise.all([getSettings(), isPreviewing()]);
  const variantClass = variant === "tinted" ? "hero-tinted" : variant === "bone" ? "hero-bone" : undefined;

  return (
    <div className={variantClass}>
      <div className="loader" aria-hidden="true"><div className="arch-mark" /></div>
      <Nav />
      {children}
      <Footer settings={settings} />
      {settings.showCookieNotice !== false && <CookieNotice />}
      {previewing && <PreviewBanner />}
      <SiteScripts />
    </div>
  );
}
