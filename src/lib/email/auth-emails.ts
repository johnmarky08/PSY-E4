import "server-only";

import { SITE_URL } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendMail } from "./mailer";
import { passwordResetEmail } from "./templates";

/**
 * Supabase only creates the one-time token (generateLink sends nothing);
 * we deliver it ourselves through Gmail. The link opens /auth/confirm,
 * which verifies the token server-side and signs the user in.
 *
 * Returns false when there is no such user. Throws if the email could not be sent.
 */
export async function sendPasswordResetEmail(
  email: string,
  opts: { sentByAdmin?: boolean } = {},
): Promise<boolean> {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email });
  if (error || !data.properties?.hashed_token) return false;

  const params = new URLSearchParams({
    token_hash: data.properties.hashed_token,
    type: "recovery",
    next: "/reset-password",
  });
  const resetUrl = `${SITE_URL}/auth/confirm?${params.toString()}`;
  const meta = (data.user?.user_metadata ?? {}) as { display_name?: unknown };
  const name = typeof meta.display_name === "string" ? meta.display_name : null;

  await sendMail({ to: email, ...passwordResetEmail({ resetUrl, name, sentByAdmin: opts.sentByAdmin }) });
  return true;
}
