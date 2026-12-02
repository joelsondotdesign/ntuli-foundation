"use client";
// News sidebar: the story's card as it will appear in "From the threshold",
// updating as the editor types. It answers the question an editor actually
// has ("what will people see?") without leaving the form.
//
// Reads the live form state; stores nothing. The image field holds a media
// ID, so its URL is looked up once per change of ID.
import { useEffect, useState } from "react";
import type { UIFieldClientComponent } from "payload";
import { useFormFields } from "@payloadcms/ui";

const CATEGORY: Record<string, string> = {
  book: "Book",
  exhibition: "Exhibition",
  opinion: "Opinion",
  interview: "Interview",
  announcement: "Announcement",
};

// The site prints dates as "30 apr 2026".
const siteDate = (iso?: unknown) => {
  if (typeof iso !== "string" || !iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d
    .toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Johannesburg" })
    .toLowerCase();
};

type MediaDoc = { url?: string | null; alt?: string | null; sizes?: { card?: { url?: string | null } } };

const NewsPreview: UIFieldClientComponent = () => {
  const title = useFormFields(([f]) => f.title?.value) as string | undefined;
  const date = useFormFields(([f]) => f.date?.value);
  const category = useFormFields(([f]) => f.category?.value) as string | undefined;
  const image = useFormFields(([f]) => f.image?.value) as number | string | MediaDoc | null | undefined;

  const [img, setImg] = useState<string | null>(null);
  const imageId = image && typeof image === "object" ? null : image;

  useEffect(() => {
    if (image && typeof image === "object") {
      setImg(image.sizes?.card?.url || image.url || null);
      return;
    }
    if (!imageId) {
      setImg(null);
      return;
    }
    let live = true;
    fetch(`/api/media/${imageId}?depth=0`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((doc: MediaDoc | null) => live && setImg(doc?.sizes?.card?.url || doc?.url || null))
      .catch(() => live && setImg(null));
    return () => {
      live = false;
    };
  }, [image, imageId]);

  const when = siteDate(date);

  return (
    <section className="ntuli-ui tw:mb-6 tw:rounded-xl tw:border tw:bg-card tw:shadow-xs" aria-labelledby="news-preview-h">
      <div className="tw:flex tw:items-baseline tw:justify-between tw:px-4 tw:pt-3.5 tw:pb-3">
        <h2 id="news-preview-h" className="tw:text-[15px] tw:font-semibold">On the home page</h2>
        <span className="tw:text-[13px] tw:text-ink-3">Preview</span>
      </div>
      <div className="tw:px-4 tw:pb-4">
        <div className="tw:rounded-lg tw:bg-paper tw:p-3 tw:ring-1 tw:ring-rule">
          {img ? (
            // The editor chose this image; alt text belongs to the site's card,
            // not this preview, which is decorative here.
            <img src={img} alt="" className="tw:aspect-[4/3] tw:w-full tw:rounded-md tw:object-cover" />
          ) : (
            <div className="tw:grid tw:aspect-[4/3] tw:w-full tw:place-items-center tw:rounded-md tw:bg-well tw:text-[13px] tw:text-ink-3">
              Add an image to see it here
            </div>
          )}
          <div className="tw:mt-3 tw:flex tw:items-center tw:gap-2 tw:text-[13px] tw:text-ink-3 tw:lining-nums tw:tabular-nums">
            <span>{when ?? "date not set"}</span>
            {category && CATEGORY[category] && (
              <span className="tw:rounded-full tw:px-2 tw:py-px tw:text-[12px] tw:text-ink-2 tw:ring-1 tw:ring-rule-2">
                {CATEGORY[category]}
              </span>
            )}
          </div>
          <p className="tw:mt-1.5 tw:text-[17px] tw:leading-snug tw:font-medium tw:text-ink">
            {title?.trim() || <span className="tw:text-ink-3">The headline appears here</span>}
          </p>
        </div>
      </div>
    </section>
  );
};

export default NewsPreview;
