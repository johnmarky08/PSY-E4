/** Shape every Server Action returns. Actions never throw to the client. */
export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; code: ErrorCode; message: string; fieldErrors?: Record<string, string> };

export type ErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "INACTIVE"
  | "SESSION_REPLACED"
  | "VALIDATION"
  | "NOT_FOUND"
  | "RATE_LIMITED"
  | "INVALID_CREDENTIALS"
  | "CONFLICT"
  | "LOCKED"
  | "LAST_ADMIN"
  | "USERNAME_TAKEN"
  | "USERNAME_COOLDOWN"
  | "INVALID_USERNAME"
  | "EMAIL_DOMAIN_NOT_ALLOWED"
  | "SIGNUP_FAILED"
  | "NOT_ENOUGH_QUESTIONS"
  | "NOT_IN_PROGRESS"
  | "ALREADY_ANSWERED"
  | "TIME_UP"
  | "CHALLENGE_CLOSED"
  | "IN_USE"
  | "DUPLICATE"
  | "INVALID_SECTION"
  | "MODULE_TRASHED"
  | "NO_SECTIONS"
  | "REAUTH_REQUIRED"
  | "NOT_ALLOWED"
  | "INTERNAL";

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  UNAUTHENTICATED: "Please sign in to continue.",
  FORBIDDEN: "You don't have permission to do that.",
  INACTIVE: "Your account has been deactivated. Contact an administrator.",
  SESSION_REPLACED: "Your account was signed in on another device, so you were signed out here.",
  VALIDATION: "Some fields are invalid.",
  NOT_FOUND: "Not found.",
  RATE_LIMITED: "Too many attempts. Please wait a few minutes and try again.",
  INVALID_CREDENTIALS: "Invalid username or password.",
  CONFLICT: "This module was changed by someone else. Reload?",
  LOCKED: "This module is being edited by someone else.",
  LAST_ADMIN: "You can't remove or demote the last active admin.",
  USERNAME_TAKEN: "That username is already taken.",
  USERNAME_COOLDOWN: "You can change your username once every 30 days.",
  INVALID_USERNAME: "Usernames are 3–20 characters: lowercase letters, numbers, _ and .",
  EMAIL_DOMAIN_NOT_ALLOWED: "This email domain is not allowed.",
  SIGNUP_FAILED: "We couldn't create an account with these details.",
  NOT_ENOUGH_QUESTIONS: "Not enough questions for these settings (at least 5 needed).",
  NOT_IN_PROGRESS: "This attempt is already finished.",
  ALREADY_ANSWERED: "This question was already answered.",
  TIME_UP: "Time is up for this challenge.",
  CHALLENGE_CLOSED: "This challenge is not open right now.",
  IN_USE: "This item is still in use.",
  DUPLICATE: "That already exists.",
  INVALID_SECTION: "The document contains an invalid section.",
  MODULE_TRASHED: "This module is in the trash.",
  NO_SECTIONS: "A module needs at least one section before it can be published.",
  REAUTH_REQUIRED: "Please confirm your identity again.",
  NOT_ALLOWED: "This action isn't available for your account.",
  INTERNAL: "Something went wrong. Please try again.",
};
