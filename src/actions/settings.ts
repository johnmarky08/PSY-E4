"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/guards";
import { check, runAction } from "@/lib/server/action";
import { audit } from "@/lib/security/audit";
import { settingSchema } from "@/lib/validation/schemas";
import type { ActionResult } from "@/lib/result";

export async function updateSetting(input: unknown): Promise<ActionResult<null>> {
  return runAction("updateSetting", async () => {
    const ctx = await requireAdmin();
    const { key, value } = settingSchema.parse(input);
    check(
      await ctx.supabase
        .from("app_settings")
        .update({ value, updated_at: new Date().toISOString(), updated_by: ctx.user.id })
        .eq("key", key),
    );
    await audit({ actorId: ctx.user.id, action: "setting_updated", target: key, details: { value } });
    revalidatePath("/admin/settings");
    revalidatePath("/challenge/leaderboard");
    return null;
  });
}
