/**
 * MCP key format, hashing and comparison. Pure (no DB, no env) so it can be unit tested.
 *
 * Key = "ota_" + 32 random bytes in base64url (43 chars): 256 bits, so a fast hash is
 * enough; there is nothing to brute-force. Only SHA-256(key) is stored. The first
 * KEY_PREFIX_LENGTH characters are stored too, to tell keys apart in the UI.
 *
 * Why not better-auth's api-key plugin: keys here carry per-app tool switches and daily
 * usage counters, verification should be one DB round trip (the DB is in another region),
 * and the plugin would change the shared auth config and add a wide table to a database
 * that is close to its size limit.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const KEY_SCHEME = "ota_";
export const KEY_PREFIX_LENGTH = 12;
const KEY_RE = /^ota_[A-Za-z0-9_-]{43}$/;

export interface NewKey {
  /** Shown to the user once, never stored. */
  plain: string;
  prefix: string;
  hash: string;
}

export function generateKey(): NewKey {
  const plain = `${KEY_SCHEME}${randomBytes(32).toString("base64url")}`;
  return { plain, prefix: keyPrefix(plain), hash: hashKey(plain) };
}

export function isWellFormedKey(value: string): boolean {
  return KEY_RE.test(value);
}

export function keyPrefix(plain: string): string {
  return plain.slice(0, KEY_PREFIX_LENGTH);
}

export function hashKey(plain: string): string {
  return createHash("sha256").update(plain, "utf8").digest("hex");
}

/** Constant-time comparison of two hex digests. */
export function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === 32 && y.length === 32 && timingSafeEqual(x, y);
}

/**
 * The key from an `Authorization: Bearer …` header, or null when the header is missing
 * or the value is not shaped like a key (rejected before any DB lookup).
 */
export function bearerKey(header: string | null): string | null {
  if (!header) return null;
  const m = header.match(/^Bearer\s+(\S+)\s*$/i);
  if (!m) return null;
  return isWellFormedKey(m[1]) ? m[1] : null;
}

/** App names are free text from the user; keep them short and on one line. */
export function cleanAppLabel(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const label = value.replace(/\s+/g, " ").trim();
  if (label.length < 1 || label.length > 40) return null;
  return label;
}
