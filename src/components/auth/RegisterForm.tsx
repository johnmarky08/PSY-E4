"use client";

import React, { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Loader2,
  Mail,
} from "lucide-react";
import { checkUsername, signUp } from "@/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  clearPostLoginLogoPending,
  markPostLoginLogoPending,
} from "@/components/ui/PsyE4Logo";
import { toast } from "@/components/ui/Toaster";
import { username as usernameSchema } from "@/lib/validation/common";
import { signUpSchema } from "@/lib/validation/schemas";

const CLIENT_RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "root",
  "support",
  "help",
  "psychquest",
  "psye4",
  "psy_e4",
  "psy.e4",
  "moderator",
  "mod",
  "system",
  "staff",
  "teacher",
]);

type UsernameStatus =
  | "idle"
  | "invalid"
  | "reserved"
  | "checking"
  | "available"
  | "taken";

export function RegisterForm({
  nextPath,
  allowedDomains,
  isSupabaseConfigured,
}: {
  nextPath?: string;
  allowedDomains: string[];
  isSupabaseConfigured: boolean;
}) {
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>("idle");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();

  const loginHref = nextPath
    ? `/login?next=${encodeURIComponent(nextPath)}`
    : "/login";

  useEffect(() => {
    const normalized = username.trim().toLowerCase();
    if (!normalized) return;
    if (!usernameSchema.safeParse(normalized).success) return;
    if (CLIENT_RESERVED_USERNAMES.has(normalized)) return;
    if (!isSupabaseConfigured) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const res = await checkUsername(normalized);
      if (cancelled) return;
      if (res.ok) {
        setUsernameStatus(res.data.available ? "available" : "taken");
      } else {
        setUsernameStatus("idle");
      }
    }, 360);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [username, isSupabaseConfigured]);

  const handleUsernameChange = (raw: string) => {
    const normalized = raw.toLowerCase().replace(/\s+/g, "");
    setUsername(normalized);
    if (fieldErrors.username) {
      setFieldErrors((prev) => ({ ...prev, username: "" }));
    }

    if (!normalized) {
      setUsernameStatus("idle");
    } else if (!usernameSchema.safeParse(normalized).success) {
      setUsernameStatus("invalid");
    } else if (CLIENT_RESERVED_USERNAMES.has(normalized)) {
      setUsernameStatus("reserved");
    } else if (isSupabaseConfigured) {
      setUsernameStatus("checking");
    } else {
      setUsernameStatus("available");
    }
  };

  const hasMinLen = password.length >= 8 && password.length <= 72;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasDigit = /[0-9]/.test(password);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = signUpSchema.safeParse({
      displayName,
      username,
      email,
      password,
    });

    const nextErrors: Record<string, string> = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "_";
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
    }
    if (password !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }
    if (CLIENT_RESERVED_USERNAMES.has(username.trim().toLowerCase())) {
      nextErrors.username = "That username is already taken.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    if (!parsed.success) return;

    startTransition(async () => {
      markPostLoginLogoPending();
      const res = await signUp(parsed.data);
      if (res.ok) {
        if (res.data.needsConfirmation) {
          clearPostLoginLogoPending();
          setConfirmationSentTo(parsed.data.email);
          toast.success("Account created! Check your email to verify.");
        }
        return;
      }

      clearPostLoginLogoPending();

      const mappedFieldErrors: Record<string, string> = {
        ...(res.fieldErrors ?? {}),
      };
      if (res.code === "USERNAME_TAKEN" || res.code === "INVALID_USERNAME") {
        mappedFieldErrors.username = res.message;
        setUsernameStatus("taken");
      }
      if (res.code === "EMAIL_DOMAIN_NOT_ALLOWED") {
        mappedFieldErrors.email = res.message;
      }

      setFieldErrors(mappedFieldErrors);
      setFormError(res.message);
      toast.error(res.message);
    });
  };

  if (confirmationSentTo) {
    return (
      <div className="space-y-4 py-2 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#c7ddb5] bg-[#EEF3E9] text-[#245A1F]">
          <Mail className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-[#0F2E12] sm:text-2xl">
            Confirm Your Email
          </h2>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-[#606F49] sm:text-sm">
            We sent a confirmation link to{" "}
            <strong className="font-semibold text-[#0F2E12]">
              {confirmationSentTo}
            </strong>
            . Open the link to activate your PSY E4 account.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:justify-center">
          <Link
            href={loginHref}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 active:scale-[0.98] hover:bg-[#3F7A2E] cursor-pointer"
          >
            <span>Proceed to Sign In</span>
            <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={() => setConfirmationSentTo(null)}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#c7ddb5] bg-white px-5 py-2.5 text-sm font-semibold text-[#4b6043] transition-colors hover:bg-[#F4F7F1] cursor-pointer"
          >
            Use Another Email
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!isSupabaseConfigured && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#c7ddb5] bg-[#EEF3E9] px-3.5 py-2.5 text-xs text-[#245A1F]">
          <span className="font-medium text-[#4b6043]">
            Preview mode: Form validation active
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="signup-display-name"
              className="block text-[13px] font-medium text-[#0F2E12] sm:text-sm"
            >
              Display Name
            </label>
            <Input
              id="signup-display-name"
              name="displayName"
              type="text"
              enterKeyHint="next"
              maxLength={60}
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                if (fieldErrors.displayName) {
                  setFieldErrors((prev) => ({ ...prev, displayName: "" }));
                }
              }}
              placeholder="e.g. A. Santos"
              autoComplete="name"
              disabled={isPending}
              hasError={Boolean(fieldErrors.displayName)}
              aria-invalid={Boolean(fieldErrors.displayName)}
            />
            {fieldErrors.displayName && (
              <p className="text-xs font-medium text-red-700">
                {fieldErrors.displayName}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <label
                htmlFor="signup-username"
                className="block text-[13px] font-medium text-[#0F2E12] sm:text-sm"
              >
                Username
              </label>
              {usernameStatus === "checking" && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#606F49]">
                  <Loader2 className="h-3 w-3 animate-spin" strokeWidth={2} aria-hidden="true" />
                  <span>Checking</span>
                </span>
              )}
              {usernameStatus === "available" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF3E9] px-2 py-0.5 text-[10.5px] font-semibold text-[#245A1F]">
                  <CheckCircle2 className="h-3 w-3" strokeWidth={2.2} aria-hidden="true" />
                  <span>Available</span>
                </span>
              )}
              {(usernameStatus === "taken" ||
                usernameStatus === "reserved") && (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10.5px] font-semibold text-red-700">
                  <AlertCircle className="h-3 w-3" strokeWidth={2.2} aria-hidden="true" />
                  <span>Unavailable</span>
                </span>
              )}
              {usernameStatus === "invalid" && (
                <span className="text-[10.5px] font-medium text-amber-800">
                  3-20 a-z/0-9/_
                </span>
              )}
            </div>

            <Input
              id="signup-username"
              name="username"
              type="text"
              enterKeyHint="next"
              maxLength={20}
              value={username}
              onChange={(e) => handleUsernameChange(e.target.value)}
              placeholder="asantos_26"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              disabled={isPending}
              hasError={
                Boolean(fieldErrors.username) ||
                usernameStatus === "taken" ||
                usernameStatus === "reserved"
              }
              aria-invalid={Boolean(fieldErrors.username)}
            />
            {fieldErrors.username && (
              <p className="text-xs font-medium text-red-700">
                {fieldErrors.username}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <label
              htmlFor="signup-email"
              className="block text-[13px] font-medium text-[#0F2E12] sm:text-sm"
            >
              Email Address
            </label>
            {allowedDomains.length > 0 && (
              <span className="text-[11px] font-medium text-[#245A1F]">
                {allowedDomains.map((d) => `@${d}`).join(", ")}
              </span>
            )}
          </div>
          <Input
            id="signup-email"
            name="email"
            type="email"
            inputMode="email"
            enterKeyHint="next"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) {
                setFieldErrors((prev) => ({ ...prev, email: "" }));
              }
            }}
            placeholder={
              allowedDomains.length > 0
                ? `student@${allowedDomains[0]}`
                : "student@university.edu"
            }
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            disabled={isPending}
            hasError={Boolean(fieldErrors.email)}
            aria-invalid={Boolean(fieldErrors.email)}
          />
          {fieldErrors.email && (
            <p className="text-xs font-medium text-red-700">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="signup-password"
            className="block text-[13px] font-medium text-[#0F2E12] sm:text-sm"
          >
            Password
          </label>
          <div className="relative">
            <Input
              id="signup-password"
              name="password"
              type={showPassword ? "text" : "password"}
              enterKeyHint="next"
              maxLength={72}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: "" }));
                }
              }}
              placeholder="Create a password"
              autoComplete="new-password"
              disabled={isPending}
              hasError={Boolean(fieldErrors.password)}
              aria-invalid={Boolean(fieldErrors.password)}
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

          {/* Semantic icon + label password validation chips (never color alone) */}
          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            {[
              { ok: hasMinLen, label: "8+ chars" },
              { ok: hasLetter, label: "1 letter" },
              { ok: hasDigit, label: "1 number" },
            ].map((rule) => (
              <span
                key={rule.label}
                className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1 font-medium transition-colors duration-150 ${
                  rule.ok
                    ? "border-[#b3cf99] bg-[#EEF3E9] text-[#245A1F]"
                    : "border-[#EEF3E9] bg-[#F8FAF6] text-[#606F49]"
                }`}
              >
                {rule.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Circle className="h-3 w-3 shrink-0 opacity-60" strokeWidth={2} aria-hidden="true" />
                )}
                <span>{rule.label}</span>
              </span>
            ))}
          </div>

          {fieldErrors.password && (
            <p className="text-xs font-medium text-red-700">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="signup-confirm-password"
            className="block text-[13px] font-medium text-[#0F2E12] sm:text-sm"
          >
            Confirm Password
          </label>
          <Input
            id="signup-confirm-password"
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            enterKeyHint="go"
            maxLength={72}
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (fieldErrors.confirmPassword) {
                setFieldErrors((prev) => ({ ...prev, confirmPassword: "" }));
              }
            }}
            placeholder="Re-enter your password"
            autoComplete="new-password"
            disabled={isPending}
            hasError={Boolean(fieldErrors.confirmPassword)}
            aria-invalid={Boolean(fieldErrors.confirmPassword)}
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
                <span>Creating account...</span>
              </>
            ) : (
              <span>Create New Account</span>
            )}
          </Button>
        </div>
      </form>

      <div className="border-t border-[#EEF3E9] pt-4 text-center text-xs text-[#606F49] sm:text-sm">
        Already registered?{" "}
        <Link
          href={loginHref}
          className="font-semibold text-[#245A1F] hover:text-[#3F7A2E] hover:underline cursor-pointer"
        >
          Sign In Instead
        </Link>
      </div>
    </div>
  );
}
