import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LinkJSXConverter, RichText, type JSXConvertersFunction } from "@payloadcms/richtext-lexical/react";
import SiteChrome from "@/components/SiteChrome";
import { pageMetadata } from "@/lib/site";
import { getArticle, getArticleSlugs } from "@/lib/content/queries";
import { categoryLabel, focalStyle, siteDate } from "@/lib/content/format";
import type { Media, News } from "@/payload-types";

// An article published after the build renders on its first visit, then is
// cached like the rest of the site (its publish also revalidates /news/<slug>).
export const dynamicParams = true;

export async function generateStaticParams() {
  const slugs = await getArticleSlugs();
  return slugs.map((slug) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

/** The story image at its `hero` size, falling back to the original. */
function heroImage(story: News): { url: string; width?: number; height?: number; alt: string } | null {
  const m: Media | null = typeof story.image === "object" && story.image ? story.image : null;
  if (!m) return null;
  const hero = m.sizes?.hero;
  if (hero?.url) return { url: hero.url, width: hero.width ?? undefined, height: hero.height ?? undefined, alt: m.alt };
  if (m.url) return { url: m.url, width: m.width ?? undefined, height: m.height ?? undefined, alt: m.alt };
  return null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const story = await getArticle(slug);
  if (!story) return {};
  return pageMetadata({
    title: `${story.title} | Ntuli Foundation`,
    description: story.summary,
    path: `/news/${story.slug}`,
    ogImage: heroImage(story) ?? undefined,
  });
}

// Links an editor makes to another document in the CMS ("internal" links).
const converters: JSXConvertersFunction = ({ defaultConverters }) => ({
  ...defaultConverters,
  ...LinkJSXConverter({
    internalDocToHref: ({ linkNode }) => {
      const doc = linkNode.fields.doc;
      const value = doc && typeof doc.value === "object" ? (doc.value as Partial<News>) : null;
      switch (doc?.relationTo) {
        case "news":
          if (value?.storyType === "article" && value.slug) return `/news/${value.slug}`;
          if (value?.storyType === "link" && value.linkUrl) return value.linkUrl;
          return "/news";
        case "archive":
          return "/archive";
        case "team":
          return "/our-team";
        default:
          return "/";
      }
    },
  }),
});

export default async function Article({ params }: Props) {
  const { slug } = await params;
  const story = await getArticle(slug);
  if (!story) notFound();

  const image = heroImage(story);
  const focus = typeof story.image === "object" ? focalStyle(story.image) : undefined;
  const portrait = image?.width && image?.height ? image.height > image.width : false;

  return (
    <SiteChrome variant="bone">
      <link rel="stylesheet" href="/assets/css/article.css" precedence="default" />

      <section className="page-hero flat article-hero">
        <div className="container">
          <a className="eyebrow article-up" href="/news"><span className="arrow" aria-hidden="true">←</span>News</a>
          <h1 className="display">{story.title}</h1>
          <p className="lead">{story.summary}</p>
          <div className="meta"><span>{siteDate(story.date)}</span><span className="chip">{categoryLabel(story.category)}</span></div>
        </div>
      </section>

      <main className="article">
        <div className="container">
          {image && (
            <figure className={portrait ? "article-image is-portrait" : "article-image"}>
              <img src={image.url} alt={image.alt} width={image.width} height={image.height} style={focus} />
            </figure>
          )}
          <div className="article-body">
            {story.body && <RichText data={story.body} converters={converters} disableContainer />}
          </div>
          <a className="text-link article-back" href="/news"><span className="arrow" aria-hidden="true">←</span>Back to news</a>
        </div>
      </main>
    </SiteChrome>
  );
}
