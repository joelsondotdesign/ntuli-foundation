import test from "node:test";
import assert from "node:assert/strict";
import { missingProductionEnv } from "./env.ts";

const vercelProd = { VERCEL: "1", VERCEL_ENV: "production" };

test("nothing is required away from Vercel", () => {
  assert.deepEqual(missingProductionEnv({}), []);
});

test("production on Vercel requires every setting", () => {
  assert.deepEqual(
    missingProductionEnv(vercelProd).sort(),
    ["BLOB_READ_WRITE_TOKEN", "DATABASE_URL", "PAYLOAD_SECRET", "SITE_URL", "SMTP_HOST"].sort(),
  );
});

test("previews need no SITE_URL (VERCEL_URL is used) and SMTP is optional", () => {
  assert.deepEqual(
    missingProductionEnv({ VERCEL: "1", VERCEL_ENV: "preview" }).sort(),
    ["BLOB_READ_WRITE_TOKEN", "DATABASE_URL", "PAYLOAD_SECRET"].sort(),
  );
});

test("a PAYLOAD_SECRET under 32 characters counts as missing", () => {
  assert.equal(missingProductionEnv({ ...vercelProd, PAYLOAD_SECRET: "short" }).includes("PAYLOAD_SECRET"), true);
});

test("a complete production environment has nothing missing", () => {
  assert.deepEqual(
    missingProductionEnv({
      ...vercelProd,
      DATABASE_URL: "postgres://x",
      PAYLOAD_SECRET: "x".repeat(32),
      BLOB_READ_WRITE_TOKEN: "t",
      SITE_URL: "https://x.vercel.app",
      SMTP_HOST: "mail.x",
    }),
    [],
  );
});
