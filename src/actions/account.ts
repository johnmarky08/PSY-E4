"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isMissingTutorialPromptColumn } from "@/lib/auth/profile-db-error";
import {
  TUTORIAL_PROMPT_COMPLETED_COOKIE,
  TUTORIAL_PROMPT_COOKIE_MAX_AGE,
} from "@/lib/auth/tutorial-onboarding";
import { requireUser } from "@/lib/auth/guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { ActionError, check, runAction } from "@/lib/server/action";
import {
  RESERVED_USERNAMES,
  countOtherActiveAdmins,
  verifyPassword,
} from "@/lib/server/auth-helpers";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";
import { isAvatarPath } from "@/lib/content/image-paths";
import { avatarUrl } from "@/lib/images/url";
import { username as usernameSchema } from "@/lib/validation/common";
import {
  changePasswordSchema,
  deleteAccountSchema,
  profileSchema,
} from "@/lib/validation/schemas";
import type { ActionResult } from "@/lib/result";

export async function updateProfile(input: unknown): Promise<ActionResult<null>> {
  return runAction("updateProfile", async () => {
    const { supabase, user } = await requireUser();
    const v = profileSchema.parse(input);
    check(
      await supabase
        .from("profiles")
        .update({ display_name: v.displayName, course: v.course, year_level: v.yearLevel ?? null, section: v.section })
        .eq("id", user.id),
    );
    revalidatePath("/account");
    revalidatePath("/", "layout");
    revalidatePath("/admin", "layout");
    return null;
  });
}

/** Mark the first-login tutorial invitation as handled for this account. */
export async function completeTutorialOnboarding(): Promise<ActionResult<null>> {
  return runAction("completeTutorialOnboarding", async () => {
    const { supabase, user, profile } = await requireUser();
    if (!profile.tutorial_prompt_completed) {
      const result = await supabase
        .from("profiles")
        .update({ tutorial_prompt_completed: true })
        .eq("id", user.id);
      if (isMissingTutorialPromptColumn(result.error)) {
        // During a rolling deployment, keep the user's choice durable until
        // migration 0002 (tutorial_prompt_completed) is applied. The cookie is scoped to this account ID.
        const cookieStore = await cookies();
        cookieStore.set(TUTORIAL_PROMPT_COMPLETED_COOKIE, user.id, {
          path: "/",
          maxAge: TUTORIAL_PROMPT_COOKIE_MAX_AGE,
          sameSite: "lax",
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
        });
      } else {
        check(result);
      }
    }
    return null;
  });
}

/** 30-day cooldown is enforced by a DB trigger (USERNAME_COOLDOWN). */
export async function changeUsername(value: unknown): Promise<ActionResult<null>> {
  return runAction("changeUsername", async () => {
    const { supabase, user, profile } = await requireUser();
    const username = usernameSchema.parse(value);
    if (username === profile.username) return null;
    if (RESERVED_USERNAMES.has(username)) throw new ActionError("USERNAME_TAKEN");
    check(await supabase.from("profiles").update({ username }).eq("id", user.id));
    await audit({ actorId: user.id, action: "username_changed", details: { from: profile.username, to: username } });
    revalidatePath("/account");
    revalidatePath("/", "layout");
    revalidatePath("/admin", "layout");
    return null;
  });
}

export async function changePassword(input: unknown): Promise<ActionResult<null>> {
  return runAction("changePassword", async () => {
    const { supabase, user } = await requireUser();
    if (!user.email) throw new ActionError("NOT_ALLOWED");
    const { currentPassword, newPassword } = changePasswordSchema.parse(input);
    await enforceRateLimit("reauthUser", user.id);
    if (!(await verifyPassword(user.email, currentPassword))) {
      throw new ActionError("INVALID_CREDENTIALS", "Current password is incorrect.");
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword, current_password: currentPassword });
    if (error) {
      throw new ActionError("VALIDATION", error.code === "same_password"
        ? "Choose a password different from your current one."
        : "Password could not be updated.");
    }
    await audit({ actorId: user.id, action: "password_changed" });
    return null;
  });
}

/**
 * Called after the browser uploaded `avatars/{userId}/{uuid}.webp`
 * (Storage RLS only lets users write inside their own folder).
 */
export async function uploadAvatarPath(path: unknown): Promise<ActionResult<{ avatarUrl: string }>> {
  return runAction("uploadAvatarPath", async () => {
    const { user, profile } = await requireUser();
    if (!isAvatarPath(path, user.id)) throw new ActionError("VALIDATION", "Invalid avatar path.");

    const admin = createAdminClient();
    const fileName = path.split("/")[1];
    const { data: files } = await admin.storage.from("avatars").list(user.id, { search: fileName, limit: 1 });
    if (!files?.some((f) => f.name === fileName)) throw new ActionError("NOT_FOUND", "Upload not found.");

    const url = avatarUrl(path);
    // avatar_url is not user-writable through the API (column grant); set it with the service role.
    check(await admin.from("profiles").update({ avatar_url: url }).eq("id", user.id));

    // Remove the previous avatar file if it was ours.
    const prefix = avatarUrl(`${user.id}/`);
    if (profile.avatar_url?.startsWith(prefix) && profile.avatar_url !== url) {
      await admin.storage.from("avatars").remove([profile.avatar_url.slice(avatarUrl("").length)]);
    }
    revalidatePath("/account");
    revalidatePath("/", "layout");
    revalidatePath("/admin", "layout");
    return { avatarUrl: url };
  });
}

/**
 * Delete own account: re-enter the password and type DELETE.
 * The last active admin cannot delete themselves.
 */
export async function deleteAccount(input: unknown): Promise<ActionResult<null>> {
  return runAction("deleteAccount", async () => {
    const { supabase, user, profile } = await requireUser();
    const { password } = deleteAccountSchema.parse(input);
    await enforceRateLimit("reauthUser", user.id);

    if (!user.email || !(await verifyPassword(user.email, password))) {
      throw new ActionError("INVALID_CREDENTIALS", "Password is incorrect.");
    }

    if (profile.role === "admin" && (await countOtherActiveAdmins(user.id)) === 0) {
      throw new ActionError("LAST_ADMIN");
    }

    const admin = createAdminClient();
    const { data: files } = await admin.storage.from("avatars").list(user.id, { limit: 100 });
    if (files?.length) await admin.storage.from("avatars").remove(files.map((f) => `${user.id}/${f.name}`));

    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw new ActionError(error.message.includes("LAST_ADMIN") ? "LAST_ADMIN" : "INTERNAL");

    await audit({ actorId: null, action: "account_deleted", target: user.id });
    await supabase.auth.signOut().catch(() => undefined);
    redirect("/login");
  });
}
