/**
 * Build guard: stops the Vercel build if the database has been reshaped by
 * Payload's dev-mode "push". Run with:
 *
 *   npx payload run scripts/check-migrations.ts
 *
 * Why: when `payload_migrations` holds a row with batch = -1 (what dev-mode
 * push leaves behind), `payload migrate` asks "It looks like you've run
 * Payload in dev mode … Would you like to proceed?". On Vercel nobody can
 * answer, the prompt is cancelled, and Payload calls `process.exit(0)` — so
 * `payload migrate && next build` carries on and deploys WITHOUT applying the
 * migrations, and nobody is told. This script runs first and fails the build
 * loudly instead.
 *
 * Exits 1 if any `payload_migrations` row has batch -1, otherwise 0 —
 * including when the table is empty or does not exist yet (a brand-new
 * database; `payload migrate` creates it). READ-ONLY: it never writes to the
 * database.
 */
import { getPayload } from "payload";
import config from "../payload.config";

async function main() {
  const payload = await getPayload({ config });
  const { pool } = payload.db;

  const { rows: exists } = await pool.query<{ table: string | null }>(
    `SELECT to_regclass('"payload_migrations"')::text AS "table"`,
  );
  if (!exists[0]?.table) {
    console.log("OK: no payload_migrations table yet (a new database); `payload migrate` will create it.");
    return;
  }

  const { rows: dev } = await pool.query<{ name: string }>(
    `SELECT name FROM "payload_migrations" WHERE batch = -1 ORDER BY name`,
  );
  if (dev.length === 0) {
    const { rows: count } = await pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM "payload_migrations"`);
    console.log(`OK: ${count[0]?.n ?? 0} migration record(s), none left by dev-mode push.`);
    return;
  }

  console.error(
    [
      "STOP: this database has been changed by Payload in dev mode (schema push).",
      `payload_migrations has ${dev.length} row(s) with batch -1: ${dev.map((r) => r.name).join(", ")}.`,
      "`payload migrate` would stop to ask a question nobody can answer during a build, then",
      "quietly skip every migration. The build has been stopped instead. Do not deploy:",
      "ask the developer to review the database schema against src/migrations and remove the dev row.",
    ].join("\n"),
  );
  process.exitCode = 1;
}

await main().catch((err) => {
  console.error("Migration check failed:", err);
  process.exitCode = 1;
});
process.exit(process.exitCode ?? 0);
