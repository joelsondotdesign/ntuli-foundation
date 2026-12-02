import type { SiteSetting } from "@/payload-types";
import { isBlank, telHref, visibleSocials } from "@/lib/content/format";
import ThemeToggle from "./ThemeToggle";

const SOCIAL_SVG_PROPS = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

const SOCIAL_ICONS = {
  x: (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  ),
  instagram: (
    <svg {...SOCIAL_SVG_PROPS}>
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  ),
  youtube: (
    <svg {...SOCIAL_SVG_PROPS}>
      <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
      <path d="m10 15 5-3-5-3z" />
    </svg>
  ),
  facebook: (
    <svg {...SOCIAL_SVG_PROPS}>
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  ),
  linkedin: (
    <svg {...SOCIAL_SVG_PROPS}>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect width="4" height="12" x="2" y="9" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  ),
};

function johannesburgYear(): string {
  return new Intl.DateTimeFormat("en-ZA", { timeZone: "Africa/Johannesburg", year: "numeric" }).format(new Date());
}

export default function Footer({ settings }: { settings: Partial<SiteSetting> }) {
  const { email, phone, addressLine1, addressLine2, blurb, motto, newsletterLabel } = settings;
  const socials = visibleSocials(settings);
  const hasEmail = !isBlank(email);
  const hasPhone = !isBlank(phone);
  const addressLines = [addressLine1, addressLine2].filter((l): l is string => !isBlank(l));
  const emailTrim = email?.trim() ?? "";
  const phoneTrim = phone?.trim() ?? "";
  const newsletterTrim = newsletterLabel?.trim() ?? "";

  return (
    <footer className="footer">
      <div className="container">
        <div className="cols">
          <div className="brand">
            <img src="/assets/img/logo-light.png" alt="The Ntuli Foundation" />
            {!isBlank(blurb) && <p>{blurb}</p>}
            {socials.length > 0 && (
              <div className="social">
                {socials.map(({ key, href, label }) => (
                  <a key={key} href={href} target="_blank" rel="noopener" aria-label={label}>
                    {SOCIAL_ICONS[key]}
                  </a>
                ))}
              </div>
            )}
          </div>
          {(hasEmail || hasPhone) && (
            <div>
              <div className="k">Contact</div>
              <ul>
                {hasEmail && <li><a href={`mailto:${emailTrim}`}>{emailTrim}</a></li>}
                {hasPhone && <li><a href={telHref(phoneTrim)}>{phoneTrim}</a></li>}
              </ul>
            </div>
          )}
          {addressLines.length > 0 && (
            <div>
              <div className="k">Visit</div>
              <ul>
                {addressLines.map((line) => (
                  <li key={line}>{line.trim()}</li>
                ))}
              </ul>
            </div>
          )}
          {(!isBlank(newsletterLabel) || hasEmail) && (
            <div>
              <div className="k">Newsletter</div>
              {!isBlank(newsletterLabel) && <ul><li>{newsletterTrim}</li></ul>}
              {hasEmail && (
                // The footer stays dark in both themes, but main.css colours this var(--white), which dark mode flips to near-black; pin light mode's #ffffff.
                <a className="subscribe" href={`mailto:${emailTrim}?subject=Subscribe`} style={{ color: "#ffffff" }}>
                  Subscribe <span aria-hidden="true">→</span>
                </a>
              )}
            </div>
          )}
        </div>
        <div className="bottom">
          <span>{`© ${johannesburgYear()} The Ntuli Foundation. All rights reserved.`}</span>
          <div className="bottom-right">
            {!isBlank(motto) && <span className="motto">{motto}</span>}
            <ThemeToggle />
          </div>
        </div>
      </div>
    </footer>
  );
}
