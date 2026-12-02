import type { News } from "@/payload-types";
import { categoryLabel, mediaSrc, siteDate } from "@/lib/content/format";

/** One story row: shared by the home page's "Latest" and the News page's earlier stories. */
export default function NewsRow({ story }: { story: News }) {
  const img = typeof story.image === "object" && story.image ? story.image : null;
  const src = mediaSrc(img, "card");
  const body = (
    <>
      <div className="thumb">{src && <img src={src} alt={img?.alt ?? ""} />}</div>
      <div>
        <div className="meta"><span>{siteDate(story.date)}</span><span className="chip">{categoryLabel(story.category)}</span></div>
        <h3>{story.title}</h3>
      </div>
      <span className="go" aria-hidden="true">→</span>
    </>
  );
  return story.storyType === "article" ? (
    <a className="news-row reveal" href={`/news/${story.slug}`}>{body}</a>
  ) : (
    <a className="news-row reveal" href={story.linkUrl ?? undefined} target="_blank" rel="noopener">{body}</a>
  );
}
