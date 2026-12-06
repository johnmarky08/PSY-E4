"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { requestPasswordReset } from "@/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { toast } from "@/components/ui/Toaster";
import { emailOnlySchema } from "@/lib/validation/schemas";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFieldError(null);
    setFormError(null);

    const parsed = emailOnlySchema.safeParse({ email });
    if (!parsed.success) {
      setFieldError(
        parsed.error.issues[0]?.message ?? "Enter a valid email address.",
      );
      return;
    }

    startTransition(async () => {
      const res = await requestPasswordReset(parsed.data);
      if (res.ok) {
        setSent(true);
        toast.success("If that email is registered, a reset link is on its way.");
      } else {
        setFormError(res.message);
        toast.error(res.message);
      }
    });
  };

  if (sent) {
    return (
      <div className="space-y-4 py-2 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#c7ddb5] bg-[#EEF3E9] text-[#245A1F]">
          <CheckCircle2 className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-[#0F2E12] sm:text-2xl">
            Check Your Inbox
          </h2>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-[#606F49] sm:text-sm">
            If an account exists for{" "}
            <strong className="font-semibold text-[#0F2E12]">{email}</strong>, we
            sent a password recovery link. It expires in 1 hour.
          </p>
        </div>
        <div className="pt-2">
          <Link
            href="/login"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#245A1F] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 active:scale-[0.98] hover:bg-[#3F7A2E] sm:w-auto cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      </div>
    );
  }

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
            htmlFor="forgot-email"
            className="block text-[13px] font-medium text-[#0F2E12] sm:text-sm"
          >
            Registered Email Address
          </label>
          <Input
            id="forgot-email"
            name="email"
            type="email"
            inputMode="email"
            enterKeyHint="send"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldError) setFieldError(null);
            }}
            placeholder="student@university.edu"
            autoComplete="email"
            autoCapitalize="none"
            disabled={isPending}
            hasError={Boolean(fieldError)}
          />
          {fieldError && (
            <p className="text-xs font-medium text-red-700">{fieldError}</p>
          )}
        </div>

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
              <span>Sending link...</span>
            </>
          ) : (
            <span>Send Recovery Link</span>
          )}
        </Button>
      </form>

      <div className="border-t border-[#EEF3E9] pt-4 text-center text-xs sm:text-sm">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 font-semibold text-[#245A1F] hover:text-[#3F7A2E] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          <span>Return to Sign In</span>
        </Link>
      </div>
    </div>
  );
}
