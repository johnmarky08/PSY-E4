"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPasswordResetEmail } from "@/lib/email/auth-emails";
import { ActionError, check, fromDbError, runAction } from "@/lib/server/action";
import { RESERVED_USERNAMES, countOtherActiveAdmins, isUsernameTaken } from "@/lib/server/auth-helpers";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";
import { uuid } from "@/lib/validation/common";
import { createUserSchema, setActiveSchema, setRoleSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "@/lib/result";

const BAN_FOREVER = "876000h"; // ~100 years

/** Create an email/password user (the email-domain allow list still applies via the DB trigger). */
export async function createUser(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction("createUser", async () => {
    const ctx = await requireAdmin();
    await enforceRateLimit("adminUserOps", ctx.user.id);
    const v = createUserSchema.parse(input);
    if (RESERVED_USERNAMES.has(v.username) || (await isUsernameTaken(v.username))) throw new ActionError("USERNAME_TAKEN");

    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.createUser({
      email: v.email,
      password: v.password,
      email_confirm: true,
      user_metadata: { username: v.username, display_name: v.displayName },
    });
    if (error || !data.user) {
      if (/already/i.test(error?.message ?? "")) throw new ActionError("DUPLICATE", "A user with this email already exists.");
      if (/EMAIL_DOMAIN_NOT_ALLOWED|Database error/i.test(error?.message ?? "")) throw new ActionError("SIGNUP_FAILED");
      throw new ActionError("INTERNAL");
    }
    if (v.role === "admin") {
      check(await admin.from("profiles").update({ role: "admin" }).eq("id", data.user.id));
    }
    await audit({ actorId: ctx.user.id, action: "user_created", target: data.user.id, details: { role: v.role } });
    revalidatePath("/admin/users");
    return { id: data.user.id };
  });
}

export async function setRole(input: unknown): Promise<ActionResult<null>> {
  return runAction("setRole", async () => {
    const ctx = await requireAdmin();
    await enforceRateLimit("adminUserOps", ctx.user.id);
    const { userId, role } = setRoleSchema.parse(input);
    const { error, data } = await createAdminClient().from("profiles").update({ role }).eq("id", userId).select("id").maybeSingle();
    if (error) throw fromDbError(error); // LAST_ADMIN surfaces here
    if (!data) throw new ActionError("NOT_FOUND");
    await audit({ actorId: ctx.user.id, action: "role_changed", target: userId, details: { role } });
    revalidatePath("/admin/users");
    return null;
  });
}

/**
 * Deactivate / reactivate. Deactivated users fail every RLS check and are
 * also banned in Auth so their refresh tokens stop working.
 */
export async function setActive(input: unknown): Promise<ActionResult<null>> {
  return runAction("setActive", async () => {
    const ctx = await requireAdmin();
    await enforceRateLimit("adminUserOps", ctx.user.id);
    const { userId, active } = setActiveSchema.parse(input);
    const admin = createAdminClient();
    const { error, data } = await admin.from("profiles").update({ is_active: active }).eq("id", userId).select("id").maybeSingle();
    if (error) throw fromDbError(error);
    if (!data) throw new ActionError("NOT_FOUND");
    const { error: banError } = await admin.auth.admin.updateUserById(userId, { ban_duration: active ? "none" : BAN_FOREVER });
    if (banError) console.error("[setActive] ban update failed", banError.message);
    await audit({ actorId: ctx.user.id, action: active ? "user_reactivated" : "user_deactivated", target: userId });
    revalidatePath("/admin/users");
    return null;
  });
}

export async function sendPasswordReset(userId: unknown): Promise<ActionResult<null>> {
  return runAction("sendPasswordReset", async () => {
    const ctx = await requireAdmin();
    await enforceRateLimit("adminUserOps", ctx.user.id);
    const id = uuid.parse(userId);
    const admin = createAdminClient();
    const { data } = await admin.auth.admin.getUserById(id);
    if (!data.user?.email) throw new ActionError("NOT_FOUND");
    try {
      if (!(await sendPasswordResetEmail(data.user.email, { sentByAdmin: true }))) throw new ActionError("NOT_FOUND");
    } catch (error) {
      if (error instanceof ActionError) throw error;
      console.error("[sendPasswordReset] email not sent:", error instanceof Error ? error.message : error);
      throw new ActionError("INTERNAL", "The reset email could not be sent. Check the Gmail settings.");
    }
    await audit({ actorId: ctx.user.id, action: "password_reset_sent", target: id });
    return null;
  });
}

export async function deleteUser(userId: unknown): Promise<ActionResult<null>> {
  return runAction("deleteUser", async () => {
    const ctx = await requireAdmin();
    await enforceRateLimit("adminUserOps", ctx.user.id);
    const id = uuid.parse(userId);
    const admin = createAdminClient();
    const { data: profile } = await admin.from("profiles").select("role, is_active").eq("id", id).maybeSingle();
    if (!profile) throw new ActionError("NOT_FOUND");
    if (profile.role === "admin" && profile.is_active && (await countOtherActiveAdmins(id)) === 0) {
      throw new ActionError("LAST_ADMIN");
    }
    const { data: files } = await admin.storage.from("avatars").list(id, { limit: 100 });
    if (files?.length) await admin.storage.from("avatars").remove(files.map((f) => `${id}/${f.name}`));
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw new ActionError(error.message.includes("LAST_ADMIN") ? "LAST_ADMIN" : "INTERNAL");
    await audit({ actorId: ctx.user.id, action: "user_deleted", target: id });
    revalidatePath("/admin/users");
    return null;
  });
}
