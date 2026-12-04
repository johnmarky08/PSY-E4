"use client";

import React, { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { checkUsername, signUp } from "@/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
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

  // Debounced live username check connected to checkUsername() in src/actions/auth.ts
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

  // Password requirement checks matching src/lib/validation/common.ts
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
      const res = await signUp(parsed.data);
      if (res.ok) {
        if (res.data.needsConfirmation) {
          setConfirmationSentTo(parsed.data.email);
          toast.success("Account created! Check your email to verify.");
        }
        return;
      }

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
        <div className="mx-auto flex h-13 w-13 items-center justify-center rounded-2xl border border-[#b3cf99] bg-[#ddead1] text-[#245A1F]">
          <svg
            className="h-6 w-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            aria-hidden="true"
          >
            <rect x="3" y="5" width="18" height="14" rx="2.5" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 7l8 6 8-6" />
          </svg>
        </div>

        <div className="space-y-1.5">
          <h2 className="font-serif text-xl font-bold text-[#0F2E12] sm:text-2xl">
            Confirm your email
          </h2>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-[#4b6043] sm:text-sm">
            We sent a confirmation link to{" "}
            <strong className="font-semibold text-[#0F2E12]">
              {confirmationSentTo}
            </strong>
            . Open the link to activate your PsychQuest account.
          </p>
        </div>

        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-center">
          <Link
            href={loginHref}
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#245A1F] px-6 py-2.5 text-sm font-semibold text-white transition-colors active:scale-[0.98] hover:bg-[#3F7A2E]"
          >
            Proceed to Sign In →
          </Link>
          <button
            type="button"
            onClick={() => setConfirmationSentTo(null)}
            className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#c7ddb5] bg-white px-5 py-2.5 text-sm font-semibold text-[#4b6043] hover:bg-[#F4F7F1] cursor-pointer"
          >
            Use another email
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!isSupabaseConfigured && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#b3cf99] bg-[#ddead1]/65 px-3.5 py-2.5 text-xs text-[#245A1F]">
          <span className="font-medium text-[#4b6043]">
            Preview mode · Form validation active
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

      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        {/* Display Name & Username side-by-side on sm+, stacked cleanly on mobile */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="signup-display-name"
              className="block text-xs font-bold uppercase tracking-wider text-[#4b6043] sm:text-sm sm:normal-case sm:tracking-normal sm:font-semibold sm:text-[#0F2E12]"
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

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-1.5">
              <label
                htmlFor="signup-username"
                className="block text-xs font-bold uppercase tracking-wider text-[#4b6043] sm:text-sm sm:normal-case sm:tracking-normal sm:font-semibold sm:text-[#0F2E12]"
              >
                Username
              </label>
              {usernameStatus === "checking" && (
                <span className="text-[11px] font-medium text-[#606F49]">
                  Checking…
                </span>
              )}
              {usernameStatus === "available" && (
                <span className="rounded-full bg-[#ddead1] px-2 py-0.5 text-[10px] font-bold text-[#245A1F]">
                  ✓ Available
                </span>
              )}
              {(usernameStatus === "taken" ||
                usernameStatus === "reserved") && (
                <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                  Unavailable
                </span>
              )}
              {usernameStatus === "invalid" && (
                <span className="text-[10px] font-semibold text-amber-800">
                  3–20 a-z/0-9/_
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

        {/* Email Address */}
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <label
              htmlFor="signup-email"
              className="block text-xs font-bold uppercase tracking-wider text-[#4b6043] sm:text-sm sm:normal-case sm:tracking-normal sm:font-semibold sm:text-[#0F2E12]"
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

        {/* Password + Compact 1-Row Mobile Requirement Pills */}
        <div className="space-y-1.5">
          <label
            htmlFor="signup-password"
            className="block text-xs font-bold uppercase tracking-wider text-[#4b6043] sm:text-sm sm:normal-case sm:tracking-normal sm:font-semibold sm:text-[#0F2E12]"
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

          {/* Mobile-first compact 3-chip horizontal validation bar */}
          <div className="grid grid-cols-3 gap-1.5 pt-0.5 text-[11px]">
            <span
              className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1 font-semibold transition-colors ${
                hasMinLen
                  ? "border-[#87ab69] bg-[#ddead1]/80 text-[#245A1F]"
                  : "border-[#EEF3E9] bg-[#F4F7F1] text-[#606F49]"
              }`}
            >
              <span>{hasMinLen ? "✓" : "○"}</span>
              <span>8+ chars</span>
            </span>
            <span
              className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1 font-semibold transition-colors ${
                hasLetter
                  ? "border-[#87ab69] bg-[#ddead1]/80 text-[#245A1F]"
                  : "border-[#EEF3E9] bg-[#F4F7F1] text-[#606F49]"
              }`}
            >
              <span>{hasLetter ? "✓" : "○"}</span>
              <span>1 letter</span>
            </span>
            <span
              className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1 font-semibold transition-colors ${
                hasDigit
                  ? "border-[#87ab69] bg-[#ddead1]/80 text-[#245A1F]"
                  : "border-[#EEF3E9] bg-[#F4F7F1] text-[#606F49]"
              }`}
            >
              <span>{hasDigit ? "✓" : "○"}</span>
              <span>1 number</span>
            </span>
          </div>

          {fieldErrors.password && (
            <p className="text-xs font-medium text-red-700">
              {fieldErrors.password}
            </p>
          )}
        </div>

        {/* Confirm Password */}
        <div className="space-y-1">
          <label
            htmlFor="signup-confirm-password"
            className="block text-xs font-bold uppercase tracking-wider text-[#4b6043] sm:text-sm sm:normal-case sm:tracking-normal sm:font-semibold sm:text-[#0F2E12]"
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

        <div className="pt-1.5">
          <Button
            type="submit"
            size="lg"
            disabled={isPending}
            aria-busy={isPending}
            className="w-full"
          >
            {isPending ? "Creating account..." : "Create Student Account"}
          </Button>
        </div>
      </form>

      <div className="border-t border-[#EEF3E9] pt-3.5 text-center text-xs text-[#4b6043] sm:text-sm">
        Already registered?{" "}
        <Link
          href={loginHref}
          className="font-bold text-[#245A1F] hover:text-[#3F7A2E] hover:underline"
        >
          Sign in instead
        </Link>
      </div>
    </div>
  );
}
