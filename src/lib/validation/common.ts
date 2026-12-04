import { z } from "zod";

export const uuid = z.uuid({ message: "Invalid id." });

/** Trimmed string with control characters removed. */
export const cleanText = (max: number, min = 0) =>
  z
    .string()
    .transform((s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim())
    .pipe(z.string().min(min, min > 0 ? "This field is required." : undefined).max(max, `Must be at most ${max} characters.`));

export const optionalText = (max: number) =>
  cleanText(max)
    .optional()
    .nullable()
    .transform((s) => (s ? s : null));

export const questionType = z.enum(["multiple_choice", "identification", "true_false"]);
export const difficulty = z.enum(["beginner", "intermediate", "advanced"]);
export const examPeriod = z.enum(["prelims", "midterms", "finals"]);
export const questionMix = z.enum(["auto_and_manual", "manual_only", "auto_only"]);

export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_.]{3,20}$/, "Usernames are 3–20 characters: lowercase letters, numbers, _ and .");

export const password = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password must be at most 72 characters.")
  .regex(/[A-Za-z]/, "Password needs at least one letter.")
  .regex(/[0-9]/, "Password needs at least one number.");

export const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address."));

export const displayName = cleanText(60, 1);

/** Accepted answers: up to 20 short unique strings. */
export const acceptedAnswers = z
  .array(cleanText(200, 1))
  .max(20)
  .transform((a) => Array.from(new Set(a)));
