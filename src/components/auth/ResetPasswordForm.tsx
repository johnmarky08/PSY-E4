"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { updatePassword } from "@/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toaster";
import { updatePasswordSchema } from "@/lib/validation/schemas";

export function ResetPasswordForm() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);

    const parsed = updatePasswordSchema.safeParse({ password });
    const nextErrors: Record<string, string> = {};
    if (!parsed.success) {
      nextErrors.password =
        parsed.error.issues[0]?.message ?? "Enter a valid password.";
    }
    if (password !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }
    if (!parsed.success) return;

    startTransition(async () => {
      const res = await updatePassword(parsed.data);
      if (!res.ok) {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        setFormError(res.message);
        toast.error(res.message);
      }
    });
  };

  return (
    <div className="space-y-4">
      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-800 sm:text-sm"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" strokeWidth={2} aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <form method="post" onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="reset-password"
            className="block text-[13px] font-medium text-[#0F2E12] sm:text-sm"
          >
            New Password
          </label>
          <div className="relative">
            <Input
              id="reset-password"
              name="password"
              type={showPassword ? "text" : "password"}
              enterKeyHint="next"
              maxLength={72}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              autoComplete="new-password"
              disabled={isPending}
              hasError={Boolean(fieldErrors.password)}
              className="pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#606F49] transition-colors hover:bg-[#EEF3E9] hover:text-[#0F2E12] cursor-pointer"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
              )}
            </button>
          </div>
          {fieldErrors.password && (
            <p className="text-xs font-medium text-red-700">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="reset-confirm-password"
            className="block text-[13px] font-medium text-[#0F2E12] sm:text-sm"
          >
            Confirm New Password
          </label>
          <Input
            id="reset-confirm-password"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            enterKeyHint="done"
            maxLength={72}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your new password"
            autoComplete="new-password"
            disabled={isPending}
            hasError={Boolean(fieldErrors.confirmPassword)}
          />
          {fieldErrors.confirmPassword && (
            <p className="text-xs font-medium text-red-700">
              {fieldErrors.confirmPassword}
            </p>
          )}
        </div>

        <div className="pt-2">
          <Button
            type="submit"
            size="lg"
            disabled={isPending}
            aria-busy={isPending}
            className="w-full"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />
                <span>Updating password...</span>
              </>
            ) : (
              <span>Update Password</span>
            )}
          </Button>
        </div>
      </form>

      <div className="border-t border-[#EEF3E9] pt-4 text-center text-xs sm:text-sm">
        <Link
          href="/forgot-password"
          className="font-semibold text-[#245A1F] hover:text-[#3F7A2E] hover:underline cursor-pointer"
        >
          Need a Fresh Recovery Link?
        </Link>
      </div>
    </div>
  );
}
