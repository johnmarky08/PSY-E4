import "server-only";

import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { ERROR_MESSAGES, type ActionResult, type ErrorCode } from "@/lib/result";

/** Throw from server code to return a typed, user-safe error. */
export class ActionError extends Error {
  constructor(
    public code: ErrorCode,
    message?: string,
    public extra?: Record<string, unknown>,
  ) {
    super(message ?? ERROR_MESSAGES[code]);
  }
}

/** SQL exception names raised by our migrations, surfaced as error codes. */
const SQL_CODES: ErrorCode[] = [
  "LAST_ADMIN",
  "CONFLICT",
  "LOCKED",
  "USERNAME_TAKEN",
  "USERNAME_COOLDOWN",
  "INVALID_USERNAME",
  "EMAIL_DOMAIN_NOT_ALLOWED",
  "FORBIDDEN",
  "NOT_FOUND",
  "INVALID_SECTION",
  "MODULE_TRASHED",
];

type PgLikeError = { code?: string; message?: string; details?: string };

/** Map a Supabase/PostgREST error to an ActionError (never leaks SQL details). */
export function fromDbError(error: PgLikeError, fallback: ErrorCode = "INTERNAL"): ActionError {
  const msg = error.message ?? "";
  for (const code of SQL_CODES) {
    if (msg.includes(code)) return new ActionError(code);
  }
  if (error.code === "23505") {
    if (msg.includes("username")) return new ActionError("USERNAME_TAKEN");
    return new ActionError("DUPLICATE");
  }
  if (error.code === "23503") return new ActionError("IN_USE");
  if (error.code === "23514" || error.code === "22P02" || error.code === "22001") {
    return new ActionError("VALIDATION");
  }
  if (error.code === "42501") return new ActionError("FORBIDDEN");
  return new ActionError(fallback);
}

/** Throw if a Supabase response carries an error. */
export function check<T>(res: { data: T; error: PgLikeError | null }, fallback?: ErrorCode): T {
  if (res.error) throw fromDbError(res.error, fallback);
  return res.data;
}

/**
 * Wrap every Server Action body. Converts thrown errors into the
 * { ok:false, code, message } shape, lets Next.js redirects/notFound pass
 * through, and logs unexpected errors server-side only.
 */
export async function runAction<T>(name: string, fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data };
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof ActionError) {
      return { ok: false, code: err.code, message: err.message };
    }
    if (err instanceof ZodError) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of err.issues) {
        const key = issue.path.join(".") || "_";
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      const first = err.issues[0]?.message;
      return {
        ok: false,
        code: "VALIDATION",
        message: first ? `${ERROR_MESSAGES.VALIDATION} ${first}` : ERROR_MESSAGES.VALIDATION,
        fieldErrors,
      };
    }
    console.error(`[action:${name}]`, err);
    return { ok: false, code: "INTERNAL", message: ERROR_MESSAGES.INTERNAL };
  }
}
