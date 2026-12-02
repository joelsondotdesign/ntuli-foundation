// src/lib/email.ts
//
// Everything the admin sends by email: the transport, and the two messages —
// an invitation when an Admin adds a colleague, and a password reset.
import type { PayloadEmailAdapter as EmailAdapter, PayloadRequest } from "payload";
import { nodemailerAdapter } from "@payloadcms/email-nodemailer";
import { SITE } from "./site";

const FROM_NAME = "The Ntuli Foundation";
const FROM_ADDRESS = process.env.SMTP_FROM || "noreply@ntulifoundation.org";

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const RESET_TTL_MS = 60 * 60 * 1000;

/**
 * The origin that links in emails point at.
 *
 * Payload 3.86 deliberately refuses to build these links from the request's
 * Host header (that would let anyone who can trigger a reset email choose
 * where its link points). With no `serverURL` in the config it falls back to
 * an empty origin, so its stock reset email carries a relative
 * `/admin/reset/…` link — dead in every mail client.
 *
 * We don't set `serverURL` to fix that, because Payload also adds it to the
 * CSRF allow-list, and an admin opened on any other origin (a Vercel preview,
 * or `localhost:3001`) would then silently lose its login cookie. Instead the
 * link origin comes from configuration, never from the request.
 *
 * SITE_URL must be set on Vercel production until the domain is cut over —
 * before that, SITE.origin is still the old cPanel site.
 */
export function emailLinkOrigin(): string {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/+$/, "");
  if (process.env.VERCEL_ENV === "production") return SITE.origin;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return `http://localhost:${process.env.PORT || 3000}`;
}

/**
 * With SMTP configured, mail goes out through the Foundation's own
 * domains.co.za mailbox. Without it, in development, each message is printed
 * to the server console *including its link*, so invitations and resets can
 * still be followed locally. In production without SMTP we return undefined
 * and Payload's own fallback logs a warning — never the link, which is a
 * live credential.
 */
export function emailAdapter() {
  if (process.env.SMTP_HOST) {
    return nodemailerAdapter({
      defaultFromAddress: FROM_ADDRESS,
      defaultFromName: FROM_NAME,
      transportOptions: {
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        // 465 is implicit TLS; 587 upgrades with STARTTLS.
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      },
    });
  }
  if (process.env.NODE_ENV === "production") return undefined;
  return devConsoleAdapter;
}

const devConsoleAdapter: EmailAdapter = ({ payload }) => ({
  name: "dev-console",
  defaultFromAddress: FROM_ADDRESS,
  defaultFromName: FROM_NAME,
  sendEmail: async (message) => {
    const text = String(message.html ?? message.text ?? "")
      .replace(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g, "$2 → $1")
      .replace(/<(br|\/p|\/h1)\s*\/?>/g, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    payload.logger.info(
      `\n── Email not sent (SMTP_HOST is unset) ──\nTo: ${String(message.to)}\nSubject: ${message.subject}\n\n${text}\n──`,
    );
  },
});

// ─── The two messages ────────────────────────────────────────────────────

type ResetArgs = { req?: PayloadRequest; token?: string; user?: { name?: string | null } };

const resetLink = (token: string) => `${emailLinkOrigin()}/admin/reset/${encodeURIComponent(token)}`;
const hello = (name?: string | null) => (name ? `Hello ${escapeHtml(name)},` : "Hello,");

/** Users auth.forgotPassword.generateEmailSubject — the reset email only. */
export function resetEmailSubject(): string {
  return "Reset your Ntuli Foundation admin password";
}

/** Users auth.forgotPassword.generateEmailHTML — the reset email only. */
export function resetEmailHTML({ token, user }: ResetArgs = {}): string {
  return layout(`
    <p>${hello(user?.name)}</p>
    <p>Someone asked to reset the password for your Ntuli Foundation admin account.</p>
    ${button(resetLink(token ?? ""), "Choose a new password")}
    <p style="color:#5f5f5f;font-size:14px">This link works for one hour. If you didn't ask for this, ignore this email — your password hasn't changed.</p>
  `);
}

/**
 * The invitation, sent by the Users afterChange hook. It is deliberately not
 * routed through Payload's forgot-password operation: from 3.90 that
 * operation reserves its rate-limit slot *outside* the caller's transaction,
 * so from inside a create it can't see the user being created, finds nobody,
 * and — by design, to avoid revealing which emails exist — silently sends
 * nothing. The Admin would see "saved" and the colleague would get no email.
 */
export function inviteEmail({ token, name, invitedBy }: { token: string; name?: string | null; invitedBy?: string | null }) {
  const login = `${emailLinkOrigin()}/admin`;
  return {
    subject: "You've been given access to the Ntuli Foundation website",
    html: layout(`
      <p>${hello(name)}</p>
      <p>${invitedBy ? escapeHtml(invitedBy) : "An administrator"} has given you access to edit the Ntuli Foundation website — news, events and the archive.</p>
      <p>To get started, choose your own password:</p>
      ${button(resetLink(token), "Choose my password")}
      <p style="color:#5f5f5f;font-size:14px">This link works for 7 days. If it has expired, go to <a href="${login}" style="color:#9a6512">${login}</a> and use <em>Forgot password?</em> with this email address.</p>
    `),
  };
}

function layout(body: string): string {
  return `<!doctype html><html><body style="margin:0;background:#fbf8f1">
<div style="max-width:520px;margin:0 auto;padding:40px 24px;font:16px/1.55 Arial,Helvetica,sans-serif;color:#1e2126">
<p style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#1c2b49;margin:0 0 28px">The Ntuli Foundation</p>
${body}
</div></body></html>`;
}

function button(href: string, label: string): string {
  return `<p style="margin:28px 0"><a href="${href}" style="display:inline-block;background:#1e2126;color:#fbf8f1;text-decoration:none;padding:12px 22px;border-radius:999px">${label}</a></p>
<p style="color:#5f5f5f;font-size:13px;word-break:break-all">Or paste this into your browser: ${href}</p>`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
