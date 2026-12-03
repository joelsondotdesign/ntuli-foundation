import config from "@payload-config";
import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { getPayload } from "payload";
import { loginForPreviewHref, safePreviewPath } from "@/lib/preview";

/*
 * The admin's Preview button opens /preview?path=/news/a-story. A signed-in
 * editor gets draft mode switched on and lands on that page; anyone else is
 * sent to sign in (and brought back here afterwards), with draft mode left off.
 *
 * Draft mode alone never shows a draft: the site's queries also require the
 * signed-in session on every request (src/lib/content/queries.ts).
 */
export async function GET(request: Request) {
  const path = safePreviewPath(new URL(request.url).searchParams.get("path"));
  const payload = await getPayload({ config });
  const { user } = await payload.auth({ headers: request.headers });
  if (!user) redirect(loginForPreviewHref(path));

  (await draftMode()).enable();
  redirect(path);
}
