import type { MetadataRoute } from "next";

import { robotsRules } from "../lib/content/seo";
import { SITE } from "../lib/site";

export default function robots(): MetadataRoute.Robots {
  return robotsRules(process.env.VERCEL_ENV, process.env.SITE_URL, SITE.origin);
}
