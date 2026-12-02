import type { Metadata } from "next";
import Link from "next/link";
import SiteChrome from "@/components/SiteChrome";
import { SITE, pageMetadata } from "@/lib/site";
import { getSettings, getHomeNews, getUpcomingEvents } from "@/lib/content/queries";
import {
  categoryLabel,
  eventDateParts,
  eventWhere,
  isBlank,
  mediaSrc,
  showEventsSection,
  showNewsSection,
  siteDate,
} from "@/lib/content/format";

export const metadata: Metadata = pageMetadata({
  title: "Ntuli Foundation | Art, Philosophy & African Indigenous Knowledge",
  description:
    "The Ntuli Foundation advances African Indigenous Knowledge Systems through the art, poetry and philosophy of Prof Pitika Ntuli — a portal between past and future.",
  path: "/",
  ogDescription:
    "A living portal into African Indigenous Knowledge Systems — grounded in the sculpture, poetry and philosophy of Prof Pitika Ntuli.",
  twitterDescription:
    "A living portal into African Indigenous Knowledge Systems — grounded in the work of Prof Pitika Ntuli.",
});

export default async function Home() {
  const [settings, news, events] = await Promise.all([getSettings(), getHomeNews(), getUpcomingEvents()]);
  return (
    <SiteChrome>
      <main>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "NGO",
                  "@id": `${SITE.origin}/#organisation`,
                  name: "Ntuli Foundation",
                  url: `${SITE.origin}/`,
                  logo: `${SITE.origin}/assets/img/logo.png`,
                  description:
                    "A South African cultural institution advancing African Indigenous Knowledge Systems through art, education and philosophy, founded on the work of Prof Pitika Ntuli.",
                  foundingLocation: { "@type": "Country", name: "South Africa" },
                  areaServed: "ZA",
                  knowsAbout: [
                    "African Indigenous Knowledge Systems",
                    "South African sculpture",
                    "African philosophy",
                    "Cultural heritage",
                    "Ubuntu",
                  ],
                  founder: { "@id": `${SITE.origin}/#pitika-ntuli` },
                  sameAs: [],
                },
                {
                  "@type": "Person",
                  "@id": `${SITE.origin}/#pitika-ntuli`,
                  name: "Pitika Ntuli",
                  honorificPrefix: "Prof",
                  jobTitle: "Sculptor, Poet, Philosopher, Educator",
                  nationality: { "@type": "Country", name: "South Africa" },
                  affiliation: { "@id": `${SITE.origin}/#organisation` },
                  sameAs: ["https://en.wikipedia.org/wiki/Pitika_Ntuli"],
                },
                {
                  "@type": "WebSite",
                  "@id": `${SITE.origin}/#website`,
                  url: `${SITE.origin}/`,
                  name: "Ntuli Foundation",
                  publisher: { "@id": `${SITE.origin}/#organisation` },
                  inLanguage: "en-ZA",
                },
              ],
            }),
          }}
        />

        {/* Hero */}
        <section className="hero-home">
          <img className="n-bg" src="/assets/img/n-bg.png" alt="" aria-hidden="true" />
          <img className="hero-sculpture" src="/assets/img/hero-sculpture.png" alt="Carved bone sculpture by Pitika Ntuli" />
          <div className="container" style={{ width: "100%" }}>
            <div className="hero-copy">
              <h1 className="display">Living archives<br /><em>ancestral voices</em><br />shared futures</h1>
              <p>Grounded in the philosophy of UBuSuSu, our work unfolds across the archive, studio, education, community, and global dialogue: intergenerational sites of living knowledge.</p>
              <Link className="btn btn-dark" href="/what-we-do" prefetch={false}>Explore our work</Link>
            </div>
          </div>
          <div className="scroll-badge" aria-hidden="true">
            <svg viewBox="0 0 100 100">
              <defs><path id="badge-circle" d="M 50,50 m -38,0 a 38,38 0 1,1 76,0 a 38,38 0 1,1 -76,0" /></defs>
              <text><textPath href="#badge-circle">Scroll to walk through —</textPath></text>
            </svg>
            <span className="badge-arrow">↓</span>
          </div>
        </section>

        {/* About */}
        <section className="about">
          <div className="container grid reveal">
            <div className="label">About<br />The Foundation</div>
            <p className="statement">The purpose of the Ntuli Foundation is to deliver public benefit in the areas of culture, heritage, and education, ensuring that African philosophical, artistic, and spiritual knowledge systems are preserved, activated, and transmitted to future generations. All assets and activities of the Foundation are applied exclusively towards these objectives.</p>
          </div>
        </section>

        {/* Studio photo */}
        <section className="photo-panel">
          <div className="container reveal">
            <div className="frame"><img src="/assets/img/studio-warehouse.jpg" alt="The studio workshop in Kew, Johannesburg — hundreds of sculptures standing where the chisel left them" /></div>
          </div>
        </section>

        {/* What we do: sticky left title, scrolling rows right */}
        <section className="wwd-band">
          <div className="container wwd-grid">
            <div className="wwd-left">
              <span className="eyebrow">What we do</span>
              <h2 className="h2">Four rooms,<br />one passage.</h2>
              <p className="note">Intergenerational sites of living knowledge: held, activated, and handed on.</p>
            </div>
            <div className="wwd-rows">
              <div className="row reveal">
                <span className="num">01</span>
                <div><h3>Living archives</h3><p>Holding and activating African knowledge through preservation, digitisation, and publication.</p></div>
              </div>
              <div className="row reveal">
                <span className="num">02</span>
                <div><h3>Studio practice</h3><p>Advancing artistic creation, mentorship, and intergenerational making.</p></div>
              </div>
              <div className="row reveal">
                <span className="num">03</span>
                <div><h3>Knowledge transmission</h3><p>Education, research, fellowship, and institutional partnership.</p></div>
              </div>
              <div className="row reveal">
                <span className="num">04</span>
                <div><h3>Public & global recognition</h3><p>Exhibitions, community engagement, and international cultural exchange.</p></div>
              </div>
            </div>
          </div>
        </section>

        {/* Focus areas */}
        <section className="focus">
          <div className="container">
            <span className="eyebrow">Focus Areas</span>
            <h2 className="h2 navy">Where the work lives.</h2>
            <div className="focus-grid">
              <div className="focus-card reveal">
                <img src="/assets/img/focus-living-archives-photo.png" alt="A gathering among the sculptures and paintings in the studio" />
                <h3>Living archives</h3>
                <p>To preserve and digitise Professor Ntuli’s work, establishing the studio as a primary archival and pedagogical site.</p>
              </div>
              <div className="focus-card reveal">
                <img src="/assets/img/focus-global-culture-photo.png" alt="Professor Pitika Ntuli speaking at a public event" />
                <h3>Global culture reach</h3>
                <p>To position African philosophical and artistic knowledge within both continental and global cultural institutions and frameworks.</p>
              </div>
              <div className="focus-card reveal">
                <img src="/assets/img/focus-living-space-photo.jpg" alt="Learners in the studio holding up their paintings" />
                <h3>Studio as a living space</h3>
                <p>To activate the studio as a dynamic site for education, performance, and meaningful community engagement.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Quote + visit strip */}
        <section className="quote-band">
          <div className="container">
            <p className="quote reveal">We do this work not as an institution keeping objects, <span className="accent">but as a return.</span></p>
            <p className="sub">Where lineage becomes living knowledge held, activated, and handed on.</p>
            <div className="visit-strip reveal">
              <div><div className="k">Opening hours</div><div className="v">Walkthroughs by appointment</div></div>
              <div><div className="k">When you visit</div><div className="v">146 10th Road, Kew, Johannesburg</div></div>
              <div><div className="k">Book</div><a className="v text-link" href="mailto:info@ntulifoundation.org">Book a walkthrough <span className="arrow">→</span></a></div>
            </div>
          </div>
        </section>

        {/* Donate */}
        <section className="donate">
          <div className="container">
            <div className="panel reveal">
              <p className="tag">This work belongs to all of us</p>
              <h2>Help carry it forward.</h2>
              <p>From bold concepts to early pilots, we support ideas with potential to scale across African communities, providing catalytic funding, strategic partnerships, and evidence-based learning.</p>
              <div className="actions">
                <a className="btn btn-light" href="mailto:info@ntulifoundation.org?subject=Donation">Donate</a>
                <a className="btn btn-outline on-navy" href="mailto:info@ntulifoundation.org?subject=Volunteering">Volunteer with us</a>
              </div>
            </div>
          </div>
        </section>

        {showEventsSection(settings.showHomeEvents, events.length) && (
          <section className="events" id="events">
            <div className="container">
              <div className="head">
                <div>
                  <span className="eyebrow">Upcoming events</span>
                  <h2 className="h2 navy">Come and stand in the room.</h2>
                </div>
                {!isBlank(settings.email) && (
                  <a className="text-link" href={`mailto:${settings.email!.trim()}?subject=Events`}>Enquire about a date <span className="arrow">→</span></a>
                )}
              </div>

              {events.map((ev) => {
                const d = eventDateParts(ev.startDate);
                return (
                  <div className="event-row reveal" key={ev.id}>
                    <div className="event-date"><span className="day">{d.day}</span><span className="month">{d.monthYear}</span></div>
                    <div className="event-body">
                      <h3>{ev.title}</h3>
                      <p className="where">{eventWhere(ev.location, ev.startDate)}</p>
                    </div>
                    {ev.actionType === "button" && (
                      <a className="btn btn-outline event-cta" href={ev.actionUrl ?? undefined}>{ev.actionLabel}</a>
                    )}
                    {ev.actionType === "label" && <span className="status event-cta">{ev.actionLabel}</span>}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Latest */}
        {showNewsSection(settings.showHomeNews, news.length) && (
          <section className="latest">
            <div className="container">
              <div className="head">
                <div>
                  <span className="eyebrow">Latest</span>
                  <h2 className="h2 navy">From the threshold</h2>
                </div>
                <Link className="text-link" href="/news" prefetch={false}>All news <span className="arrow">→</span></Link>
              </div>
              {news.map((n) => {
                const img = typeof n.image === "object" && n.image ? n.image : null;
                const src = mediaSrc(img, "card");
                const body = (
                  <>
                    <div className="thumb">{src && <img src={src} alt={img?.alt ?? ""} />}</div>
                    <div>
                      <div className="meta"><span>{siteDate(n.date)}</span><span className="chip">{categoryLabel(n.category)}</span></div>
                      <h3>{n.title}</h3>
                    </div>
                    <span className="go" aria-hidden="true">→</span>
                  </>
                );
                return n.storyType === "article" ? (
                  <a className="news-row reveal" href={`/news/${n.slug}`} key={n.id}>{body}</a>
                ) : (
                  <a className="news-row reveal" href={n.linkUrl ?? undefined} target="_blank" rel="noopener" key={n.id}>{body}</a>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </SiteChrome>
  );
}
