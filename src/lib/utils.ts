import { ERROR_MESSAGES, type ActionResult, type ErrorCode } from "./result";

export function cn(...inputs: Array<string | false | null | undefined>) {
  return inputs.filter(Boolean).join(" ");
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function ok<T = null>(data: T): ActionResult<T> {
  return { ok: true, data };
}

export function err<T = never>(
  code: ErrorCode,
  message?: string,
  fieldErrors?: Record<string, string>,
): ActionResult<T> {
  return {
    ok: false,
    code,
    message: message ?? ERROR_MESSAGES[code],
    ...(fieldErrors ? { fieldErrors } : {}),
  };
}

export { ERROR_MESSAGES, type ActionResult, type ErrorCode };
