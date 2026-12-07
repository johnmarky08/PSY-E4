import "server-only";

import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/**
 * Guest quizzes are never stored on the server, yet their answers must not reach the
 * browser before an item is answered. The server seals each attempt's answer key with
 * AES-256-GCM and hands the opaque token to the browser, which sends it back with every
 * answer. Tampering or a foreign key fails authentication, so a token can only ever be
 * graded as the server issued it.
 *
 * Key: GUEST_QUIZ_SECRET when set, otherwise derived (HKDF) from the service role key,
 * which every deployment already has. Rotating either invalidates open guest quizzes
 * only (they can start a new one).
 */
const VERSION = "v1";

let cachedKey: Buffer | null = null;
function key(): Buffer {
  if (cachedKey) return cachedKey;
  const secret = process.env.GUEST_QUIZ_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("GUEST_QUIZ_SECRET or SUPABASE_SERVICE_ROLE_KEY must be set for guest quizzes.");
  cachedKey = Buffer.from(hkdfSync("sha256", secret, "psy-e4-guest-quiz", "answer-key-v1", 32));
  return cachedKey;
}

export function seal(payload: unknown): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(payload), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${VERSION}.${Buffer.concat([iv, tag, body]).toString("base64url")}`;
}

/** The sealed payload, or null if the token is malformed, tampered with or from another key. */
export function unseal<T>(token: string): T | null {
  try {
    const [version, data] = token.split(".");
    if (version !== VERSION || !data) return null;
    const raw = Buffer.from(data, "base64url");
    if (raw.length < 29) return null;
    const decipher = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const json = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}
