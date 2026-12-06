import "server-only";

import nodemailer, { type Transporter } from "nodemailer";

/**
 * Gmail SMTP sender (Nodemailer). Needs a Google App Password, not the
 * account password: Google Account -> Security -> 2-Step Verification -> App passwords.
 * A personal Gmail account can send about 500 emails a day.
 */
let cached: Transporter | null = null;

function getTransport(): Transporter {
  if (cached) return cached;
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "");
  if (!user || !pass) {
    throw new Error("Missing environment variable GMAIL_USER or GMAIL_APP_PASSWORD");
  }
  cached = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });
  return cached;
}

export type MailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export async function sendMail(message: MailMessage): Promise<void> {
  const user = process.env.GMAIL_USER!;
  const fromName = process.env.MAIL_FROM_NAME ?? "PSY E4 Academic Hub";
  await getTransport().sendMail({
    from: { name: fromName, address: user },
    to: message.to,
    subject: message.subject,
    html: message.html,
    text: message.text,
  });
}
