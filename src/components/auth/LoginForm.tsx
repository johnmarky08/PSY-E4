"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { signIn } from "@/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toaster";
import { signInSchema } from "@/lib/validation/schemas";

function callbackErrorMessage(code?: string | null): string | null {
  if (!code) return null;
  if (code === "link") {
    return "That verification or password reset link is invalid or has expired. Please sign in or request a new link.";
  }
  if (code === "inactive") {
    return "Your account has been deactivated. Contact an administrator.";
  }
  return "Please sign in to continue.";
}

export function LoginForm({
  nextPath,
  urlError,
  isSupabaseConfigured,
}: {
  nextPath?: string;
  urlError?: string | null;
  isSupabaseConfigured: boolean;
}) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(() =>
    callbackErrorMessage(urlError),
  );
  const [isPending, startTransition] = useTransition();

  const signupHref = nextPath
    ? `/signup?next=${encodeURIComponent(nextPath)}`
    : "/signup";

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const payload = {
      identifier,
      password,
      ...(nextPath ? { next: nextPath } : {}),
    };

    const parsed = signInSchema.safeParse(payload);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "_";
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    startTransition(async () => {
      const res = await signIn(parsed.data);
      if (!res.ok) {
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        setFormError(res.message);
        toast.error(res.message);
      }
    });
  };

  return (
    <div className="space-y-4">
      {!isSupabaseConfigured && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#b3cf99] bg-[#ddead1]/65 px-3.5 py-2.5 text-xs text-[#245A1F]">
          <span className="font-medium text-[#4b6043]">
            Preview mode (<code className="font-mono">.env.local</code> not set)
          </span>
          <Link href="/" className="font-bold text-[#245A1F] underline">
            Open Dashboard →
          </Link>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-800 sm:text-sm"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-3.5 sm:space-y-4">
        {/* Username or Email */}
        <div className="space-y-1.5">
          <label
            htmlFor="login-identifier"
            className="block text-xs font-bold uppercase tracking-wider text-[#4b6043] sm:text-sm sm:normal-case sm:tracking-normal sm:font-semibold sm:text-[#0F2E12]"
          >
            Username or Email
          </label>
          <Input
            id="login-identifier"
            name="identifier"
            type="text"
            enterKeyHint="next"
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value);
              if (fieldErrors.identifier) {
                setFieldErrors((prev) => ({ ...prev, identifier: "" }));
              }
            }}
            placeholder="asantos or student@university.edu"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            disabled={isPending}
            hasError={Boolean(fieldErrors.identifier)}
            aria-invalid={Boolean(fieldErrors.identifier)}
            aria-describedby={
              fieldErrors.identifier ? "login-identifier-error" : undefined
            }
          />
          {fieldErrors.identifier && (
            <p
              id="login-identifier-error"
              className="text-xs font-medium text-red-700"
            >
              {fieldErrors.identifier}
            </p>
          )}
        </div>

        {/* Password + Forgot Password touch link */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="block text-xs font-bold uppercase tracking-wider text-[#4b6043] sm:text-sm sm:normal-case sm:tracking-normal sm:font-semibold sm:text-[#0F2E12]"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="py-0.5 text-xs font-bold text-[#245A1F] hover:text-[#3F7A2E] hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <div className="relative">
            <Input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              enterKeyHint="go"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: "" }));
                }
              }}
              placeholder="Enter your password"
              autoComplete="current-password"
              disabled={isPending}
              hasError={Boolean(fieldErrors.password)}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? "login-password-error" : undefined
              }
              className="pr-16"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 min-w-12 items-center justify-center rounded-xl px-2.5 text-xs font-bold text-[#4b6043] active:bg-[#ddead1] hover:bg-[#ddead1]/60 hover:text-[#0F2E12] cursor-pointer"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>

          {fieldErrors.password && (
            <p
              id="login-password-error"
              className="text-xs font-medium text-red-700"
            >
              {fieldErrors.password}
            </p>
          )}
        </div>

        <div className="pt-1.5">
          <Button
            type="submit"
            size="lg"
            disabled={isPending}
            aria-busy={isPending}
            className="w-full"
          >
            {isPending ? "Signing in..." : "Sign In"}
          </Button>
        </div>
      </form>

      <div className="border-t border-[#EEF3E9] pt-4 text-center text-xs text-[#4b6043] sm:text-sm">
        New to PsychQuest?{" "}
        <Link
          href={signupHref}
          className="font-bold text-[#245A1F] hover:text-[#3F7A2E] hover:underline"
        >
          Create a student account
        </Link>
      </div>
    </div>
  );
}
