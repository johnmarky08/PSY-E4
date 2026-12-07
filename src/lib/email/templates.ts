import "server-only";

import { SITE_URL } from "@/lib/env";

/*
 * Transactional email templates in the site's botanical palette.
 * Email clients ignore <style> blocks and modern CSS, so the markup is
 * table-based with inline styles only.
 */

const C = {
  moss: "#0F2E12",
  hunter: "#245A1F",
  forest: "#3F7A2E",
  tea: "#A9C78B",
  mist: "#CFE1B9",
  sage: "#606F49",
  olive: "#4b6043",
  line: "#ddead1",
  wash: "#EEF3E9",
  page: "#F3F6F0",
};

const FONT = "Inter, 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Mail clients can only load the logo from a public https address. */
function logoCell(): string {
  if (!SITE_URL.startsWith("https://")) return "";
  return `<td width="44" valign="middle" style="padding-right:12px;">
      <img src="${SITE_URL}/psy-e4-logo.png" width="44" height="44" alt="" style="display:block;width:44px;height:44px;border-radius:12px;background:#ffffff;border:0;" />
    </td>`;
}

function layout(opts: { preheader: string; heading: string; subheading: string; body: string }): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light" />
<meta name="supported-color-schemes" content="light" />
<title>${escapeHtml(opts.heading)}</title>
</head>
<body style="margin:0;padding:0;background:${C.page};-webkit-font-smoothing:antialiased;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(opts.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.page};">
  <tr>
    <td align="center" style="padding:28px 12px 40px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;font-family:${FONT};">

        <!-- Deep moss header -->
        <tr>
          <td bgcolor="${C.moss}" style="background:${C.moss};background-image:linear-gradient(135deg,#0F2E12 0%,#163B19 58%,#245A1F 100%);border-radius:24px 24px 0 0;padding:28px 28px 44px;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                ${logoCell()}
                <td valign="middle">
                  <div style="font-size:18px;font-weight:800;letter-spacing:0.2em;text-transform:uppercase;color:#F1F8EB;line-height:1;">PSY E4</div>
                  <div style="margin-top:6px;font-size:10px;font-weight:600;letter-spacing:0.13em;text-transform:uppercase;color:${C.mist};">Psychology Academic Hub</div>
                </td>
              </tr>
            </table>
            <div style="margin-top:20px;font-size:11px;font-weight:500;color:${C.mist};">Bachelor of Science in Psychology &nbsp;&rsaquo;&nbsp; <span style="color:#DCEBCA;">Student Access</span></div>
            <h1 style="margin:6px 0 0;font-size:26px;font-weight:700;letter-spacing:-0.025em;line-height:1.16;color:#ffffff;">${escapeHtml(opts.heading)}</h1>
            <p style="margin:6px 0 0;font-size:13px;line-height:1.6;color:${C.mist};">${escapeHtml(opts.subheading)}</p>
          </td>
        </tr>

        <!-- White card -->
        <tr>
          <td style="background:#ffffff;border:1px solid ${C.line};border-top:0;border-radius:0 0 24px 24px;padding:32px 28px 28px;color:${C.moss};font-size:14px;line-height:1.65;">
            ${opts.body}
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td align="center" style="padding:22px 16px 0;font-size:11px;line-height:1.6;color:${C.sage};">
            <div style="font-weight:600;color:${C.olive};">PSY E4 &middot; Bachelor of Science in Psychology</div>
            <div style="margin-top:4px;">Read, Practice, and Master Core Psychology.</div>
            <div style="margin-top:4px;">This is an automated message &mdash; replies are not monitored.</div>
          </td>
        </tr>

      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0;">
  <tr>
    <td bgcolor="${C.hunter}" style="background:${C.hunter};border-radius:12px;">
      <a href="${href}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:12px;">${escapeHtml(label)} &rarr;</a>
    </td>
  </tr>
</table>`;
}

export type EmailContent = { subject: string; html: string; text: string };

export function passwordResetEmail(opts: {
  resetUrl: string;
  name?: string | null;
  sentByAdmin?: boolean;
}): EmailContent {
  const href = escapeHtml(opts.resetUrl);
  const greeting = opts.name ? `Hi ${escapeHtml(opts.name)},` : "Hi there,";
  const intro = opts.sentByAdmin
    ? "An administrator of PSY E4 sent you a link to set a new password for your account."
    : "We received a request to reset the password for your PSY E4 account.";

  const body = `
    <p style="margin:0 0 12px;font-size:15px;font-weight:600;color:${C.moss};">${greeting}</p>
    <p style="margin:0;color:${C.olive};">${intro} Use the button below to choose a new one.</p>

    ${button(href, "Set a New Password")}

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="background:${C.wash};border:1px solid ${C.line};border-radius:14px;padding:14px 16px;font-size:12px;line-height:1.6;color:${C.olive};">
          <strong style="color:${C.hunter};">Single use &middot; expires in 1 hour.</strong><br />
          After opening the link, set your new password within 15 minutes.
        </td>
      </tr>
    </table>

    <p style="margin:22px 0 6px;font-size:12px;color:${C.sage};">Button not working? Copy this link into your browser:</p>
    <p style="margin:0;font-size:12px;line-height:1.5;word-break:break-all;"><a href="${href}" target="_blank" style="color:${C.forest};text-decoration:underline;">${href}</a></p>

    <div style="margin-top:24px;padding-top:18px;border-top:1px solid ${C.wash};font-size:12px;line-height:1.6;color:${C.sage};">
      Didn&rsquo;t ask for this? You can safely ignore this email &mdash; your password stays the same until you set a new one.
    </div>`;

  const text = [
    opts.name ? `Hi ${opts.name},` : "Hi there,",
    "",
    `${intro} Open the link below to choose a new one:`,
    "",
    opts.resetUrl,
    "",
    "The link works once and expires in 1 hour. After opening it, set your new password within 15 minutes.",
    "",
    "Didn't ask for this? Ignore this email. Your password stays the same.",
    "",
    "PSY E4 · Bachelor of Science in Psychology",
  ].join("\n");

  return {
    subject: "Reset your PSY E4 password",
    html: layout({
      preheader: "Use this link to set a new password. It expires in 1 hour.",
      heading: "Password Recovery",
      subheading: "A one-time link to set a new password",
      body,
    }),
    text,
  };
}
