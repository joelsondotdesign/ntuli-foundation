import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { SerializedAutoLinkNode, SerializedLinkNode } from "@payloadcms/richtext-lexical";
import { RichText, type JSXConverter, type JSXConvertersFunction } from "@payloadcms/richtext-lexical/react";
import SiteChrome from "@/components/SiteChrome";
import { SITE, pageMetadata } from "@/lib/site";
import { getArticle, getArticleSlugs } from "@/lib/content/queries";
import { categoryLabel, focalStyle, siteDate } from "@/lib/content/format";
import { linkHref } from "@/lib/content/richtext";
import { articleJsonLd, articleMeta, jsonLd } from "@/lib/content/seo";
import type { Media } from "@/payload-types";

// An article published after the build renders on its first visit, then is
// cached like the rest of the site (its publish also revalidates /news/<slug>).
export const dynamicParams = true;

export async function generateStaticParams() {
  const slugs = await getArticleSlugs();
  return slugs.map((slug) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

/** An image at its `hero` size, falling back to the original. */
function heroImage(m: Media | null): { url: string; width?: number; height?: number; alt: string } | null {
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
  const meta = articleMeta(story);
  return pageMetadata({
    title: meta.title,
    description: meta.description,
    path: `/news/${story.slug}`,
    ogImage: heroImage(meta.image) ?? undefined,
  });
}

/*
 * Links are resolved and sanitised in one place (src/lib/content/richtext.ts),
 * shared with the Archive overlay. Payload's own JSX link converter does not
 * sanitise, so an editor-supplied javascript: or data: address could render.
 * A link that cannot be resolved shows its words without a link.
 */
const link: JSXConverter<SerializedLinkNode | SerializedAutoLinkNode> = ({ node, nodesToJSX }) => {
  const children = nodesToJSX({ nodes: node.children });
  const href = linkHref(node.fields);
  if (!href) return <>{children}</>;
  return node.fields.newTab ? (
    <a href={href} rel="noopener noreferrer" target="_blank">{children}</a>
  ) : (
    <a href={href}>{children}</a>
  );
};

const converters: JSXConvertersFunction = ({ defaultConverters }) => ({
  ...defaultConverters,
  link,
  autolink: link,
  // Backstop for content the editor no longer offers (e.g. a Relationship
  // block): render nothing rather than the words "unknown node".
  unknown: () => null,
});

export default async function Article({ params }: Props) {
  const { slug } = await params;
  const story = await getArticle(slug);
  if (!story) notFound();

  const image = heroImage(typeof story.image === "object" ? story.image : null);
  const focus = typeof story.image === "object" ? focalStyle(story.image) : undefined;
  const portrait = image?.width && image?.height ? image.height > image.width : false;

  return (
    <SiteChrome variant="bone">
      <link rel="stylesheet" href="/assets/css/article.css" precedence="default" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(articleJsonLd(story, SITE.origin)) }} />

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
