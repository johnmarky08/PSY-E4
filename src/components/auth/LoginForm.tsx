"use client";

import React, { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { signIn } from "@/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  clearPostLoginLogoPending,
  markPostLoginLogoPending,
} from "@/components/ui/PsyE4Logo";
import { toast } from "@/components/ui/Toaster";
import { dialog } from "@/components/ui/Dialog";
import {
  SESSION_REPLACED_MESSAGE,
  SESSION_REPLACED_TITLE,
} from "@/components/auth/SessionWatcher";
import { signInSchema } from "@/lib/validation/schemas";

function callbackErrorMessage(code?: string | null): string | null {
  if (!code) return null;
  if (code === "link") {
    return "That verification or password reset link is invalid or has expired. Please sign in or request a new link.";
  }
  if (code === "inactive") {
    return "Your account has been deactivated. Contact an administrator.";
  }
  if (code === "replaced") {
    return "You were signed out because your account was signed in on another device.";
  }
  if (code === "session") {
    return "Your session has expired. Please sign in again.";
  }
  return "Please sign in to continue.";
}

export function LoginForm({
  nextPath,
  urlError,
  noticeShown = false,
  isSupabaseConfigured,
}: {
  nextPath?: string;
  urlError?: string | null;
  noticeShown?: boolean;
  isSupabaseConfigured: boolean;
}) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(() =>
    callbackErrorMessage(urlError),
  );
  const [isPending, startTransition] = useTransition();

  // Signed out because the account signed in on another device: explain it in a modal
  // (unless the session watcher already did before redirecting here).
  const replacedNoticeShownRef = useRef(false);
  useEffect(() => {
    if (urlError !== "replaced" || noticeShown || replacedNoticeShownRef.current) return;
    replacedNoticeShownRef.current = true;
    void dialog.alert({
      title: SESSION_REPLACED_TITLE,
      message: SESSION_REPLACED_MESSAGE,
      confirmLabel: "OK",
      tone: "warning",
    });
  }, [urlError, noticeShown]);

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

    if (!isSupabaseConfigured) {
      markPostLoginLogoPending();
      startTransition(() => {
        router.push(nextPath ?? "/");
      });
      return;
    }

    startTransition(async () => {
      markPostLoginLogoPending();
      const res = await signIn(parsed.data);
      if (!res.ok) {
        clearPostLoginLogoPending();
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        setFormError(res.message);
        toast.error(res.message);
      }
    });
  };

  return (
    <div className="space-y-4">
      {!isSupabaseConfigured && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c7ddb5] bg-[#EEF3E9] px-3.5 py-2.5 text-xs text-[#245A1F]">
          <span className="font-medium text-[#4b6043]">
            Preview mode (<code className="font-mono">.env.local</code> not set)
          </span>
          <Link
            href="/"
            onClick={() => markPostLoginLogoPending()}
            className="inline-flex items-center gap-1 font-semibold text-[#245A1F] hover:underline cursor-pointer"
          >
            <span>Open Dashboard</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      )}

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
            htmlFor="login-identifier"
            className="block text-[13px] font-medium text-[#0F2E12] sm:text-sm"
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
            placeholder="Enter your username or email"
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

        <div className="space-y-1.5">
          <label
            htmlFor="login-password"
            className="block text-[13px] font-medium text-[#0F2E12] sm:text-sm"
          >
            Password
          </label>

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

          <div className="flex items-start justify-between gap-2 pt-0.5">
            <div className="min-w-0 flex-1">
              {fieldErrors.password && (
                <p
                  id="login-password-error"
                  className="text-xs font-medium text-red-700"
                >
                  {fieldErrors.password}
                </p>
              )}
            </div>
            <Link
              href="/forgot-password"
              className="shrink-0 py-0.5 text-xs font-semibold text-[#245A1F] hover:text-[#3F7A2E] hover:underline cursor-pointer"
            >
              Forgot Password?
            </Link>
          </div>
        </div>

        <div className="pt-1">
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
                <span>Signing in...</span>
              </>
            ) : (
              <span>Sign In</span>
            )}
          </Button>
        </div>
      </form>

      <div className="border-t border-[#EEF3E9] pt-4 text-center text-xs text-[#606F49] sm:text-sm">
        New to PSY E4?{" "}
        <Link
          href={signupHref}
          className="font-semibold text-[#245A1F] hover:text-[#3F7A2E] hover:underline cursor-pointer"
        >
          Create New Account
        </Link>
      </div>
    </div>
  );
}
