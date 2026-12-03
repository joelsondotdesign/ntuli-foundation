import type { MetadataRoute } from "next";

import { getArticlesForSitemap } from "../../lib/content/queries";
import { sitemapEntries } from "../../lib/content/seo";
import { SITE } from "../../lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return sitemapEntries(SITE.origin, await getArticlesForSitemap());
}
