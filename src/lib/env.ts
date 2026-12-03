/**
 * Settings the site cannot run without once it is deployed on Vercel.
 * Pure on purpose (no imports) so tests can load it and payload.config.ts can
 * call it before anything else starts.
 */
export function missingProductionEnv(env: Record<string, string | undefined>): string[] {
  if (!env.VERCEL) return [];

  const missing: string[] = [];
  if (!env.DATABASE_URL) missing.push("DATABASE_URL");
  if (!env.PAYLOAD_SECRET || env.PAYLOAD_SECRET.length < 32) missing.push("PAYLOAD_SECRET");
  if (!env.BLOB_READ_WRITE_TOKEN) missing.push("BLOB_READ_WRITE_TOKEN");

  // Previews get their own address (VERCEL_URL) and may go without real mail.
  if (env.VERCEL_ENV === "production") {
    if (!env.SITE_URL) missing.push("SITE_URL");
    if (!env.SMTP_HOST) missing.push("SMTP_HOST");
  }
  return missing;
}
