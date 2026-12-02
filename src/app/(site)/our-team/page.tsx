import type { Metadata } from "next";
import SiteChrome from "@/components/SiteChrome";
import { pageMetadata } from "@/lib/site";
import { getTeam } from "@/lib/content/queries";
import { focalStyle, mediaSrc } from "@/lib/content/format";
import type { Team } from "@/payload-types";

export const metadata: Metadata = pageMetadata({
  title: "Our team | Ntuli Foundation",
  description:
    "The keepers of the portal: Prof Pitika Ntuli, Antoinette Ntuli, and the team carrying the Ntuli Foundation's work across art, heritage and education.",
  path: "/our-team",
  ogDescription:
    "Prof Pitika Ntuli, Antoinette Ntuli, and the team carrying the Foundation's work across art, heritage and education.",
});

function Person({ person }: { person: Team }) {
  const photo = typeof person.photo === "object" && person.photo ? person.photo : null;
  const src = mediaSrc(photo, "card");
  return (
    <div className="person reveal">
      {photo && src && <img src={src} alt={photo.alt} style={focalStyle(photo)} />}
      <h3>{person.name}</h3>
      <div className="role">{person.role}</div>
      <p className="bio">{person.bio}</p>
    </div>
  );
}

export default async function OurTeam() {
  const { founders, team } = await getTeam();

  return (
    <SiteChrome variant="tinted">
      <section className="page-hero centered no-pb">
        <div className="container">
          <h1 className="display">The keepers<br /><em>of the portal.</em></h1>
          <p className="lead">Custodians, makers, and scholars, the people who hold the<br />Foundation’s work and carry it forward.</p>
        </div>
      </section>

      <main>

        {founders.length > 0 && (
          <section className="team-section">
            <div className="container">
              <span className="eyebrow">The founders</span>
              <div className="founders-grid">
                {founders.map((p) => <Person key={p.id} person={p} />)}
              </div>
            </div>
          </section>
        )}

        {team.length > 0 && (
          <section className="team-section on-bone">
            <div className="container">
              <span className="eyebrow">The Team</span>
              <div className="people-grid">
                {team.map((p) => <Person key={p.id} person={p} />)}
              </div>
            </div>
          </section>
        )}

      </main>
    </SiteChrome>
  );
}
