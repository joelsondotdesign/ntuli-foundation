import type { Metadata } from "next";
import SiteChrome from "@/components/SiteChrome";
import NewsRow from "@/components/NewsRow";
import { pageMetadata } from "@/lib/site";
import { getNewsList } from "@/lib/content/queries";
import { categoryLabel, isBlank, mediaSrc, siteDate } from "@/lib/content/format";

export const metadata: Metadata = pageMetadata({
  title: "News | Ntuli Foundation",
  description:
    "From the threshold: books, exhibitions and opinions from the Ntuli Foundation and the studio of Prof Pitika Ntuli.",
  path: "/news",
  ogDescription:
    "Books, exhibitions and opinions from the Ntuli Foundation and the studio of Prof Pitika Ntuli.",
});

export default async function News() {
  const stories = await getNewsList();
  const [featured, ...earlier] = stories;
  const img = featured && typeof featured.image === "object" && featured.image ? featured.image : null;
  const src = mediaSrc(img, "hero");
  const isLink = featured?.storyType !== "article";
  const buttonLabel = isBlank(featured?.linkLabel)
    ? isLink ? "Read the story" : "Read the article"
    : featured!.linkLabel!.trim();

  return (
    <SiteChrome variant="bone">
      <section className="page-hero flat">
        <div className="container">
          <span className="eyebrow">News</span>
          <h1 className="display">From the threshold.</h1>
          <p className="lead">Books, exhibitions, and opinions — news from the Foundation and the studio.</p>
        </div>
      </section>

      <main>
        {featured && (
          <section className="featured">
            <div className="container grid">
              <div className="thumb reveal">{src && <img src={src} alt={img?.alt ?? ""} />}</div>
              <div className="reveal">
                <div className="meta"><span>{siteDate(featured.date)}</span><span className="chip">{categoryLabel(featured.category)}</span></div>
                <h2>{featured.title}</h2>
                <p>{featured.summary}</p>
                {isLink ? (
                  <a className="btn btn-outline" href={featured.linkUrl ?? undefined} target="_blank" rel="noopener">{`${buttonLabel} `}<span aria-hidden="true">→</span></a>
                ) : (
                  <a className="btn btn-outline" href={`/news/${featured.slug}`}>{`${buttonLabel} `}<span aria-hidden="true">→</span></a>
                )}
              </div>
            </div>
          </section>
        )}

        {earlier.length > 0 && (
          <section className="earlier">
            <div className="container">
              {earlier.map((n) => (
                <NewsRow story={n} key={n.id} />
              ))}
            </div>
          </section>
        )}
      </main>
    </SiteChrome>
  );
}
