// One check for every link field an editor fills in (news, events, archive,
// social links). `new URL()` alone accepts `javascript:` and `data:`, and
// rejects nothing an editor is likely to type wrongly — "www.bookshop.co.za"
// without https:// would be stored as a relative link that 404s on the site.
//
// Returns true, or a plain-English message (Payload shows it on the field).

export function checkWebAddress(value: string | null | undefined, opts: { mailto?: boolean } = {}): true | string {
  const raw = (value ?? "").trim();
  if (!raw) return true;

  if (opts.mailto && /^[^\s@:/]+@[^\s@/]+\.[^\s@/]+$/.test(raw)) {
    return `To make an email link, write it as mailto:${raw}`;
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(raw)) {
      return `Add https:// to the start, like this: https://${raw}`;
    }
    return opts.mailto
      ? "That does not look like a web address. Use https://… or mailto:someone@example.com"
      : "That does not look like a web address. Copy it from your browser’s address bar — it should start with https://";
  }

  if (url.protocol === "https:" || url.protocol === "http:") {
    return url.hostname ? true : "That web address is incomplete. Copy it from your browser’s address bar.";
  }
  if (opts.mailto && url.protocol === "mailto:") {
    return url.pathname.includes("@") ? true : "Add the email address after mailto:, for example mailto:info@ntulifoundation.org";
  }
  return opts.mailto
    ? "Only web addresses (https://…) and email links (mailto:…) can be used here."
    : "Only web addresses that start with https:// can be used here.";
}
