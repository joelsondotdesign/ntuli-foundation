import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import { safePreviewPath } from "@/lib/preview";

/** The preview banner's "Exit preview": draft mode off, back to the same page as visitors see it. */
export async function GET(request: Request) {
  (await draftMode()).disable();
  redirect(safePreviewPath(new URL(request.url).searchParams.get("path")));
}
