// Password hashing with scrypt, built into Node (no extra dependency).
//
// Stored format: scrypt$N$r$p$<salt>$<hash> (salt and hash in base64).
// The settings are stored with each hash, so they can be raised later
// without breaking existing passwords.

import { randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";

// OWASP's recommended scrypt settings: N=2^15, r=8, p=3 (about 32 MiB per hash).
const SETTINGS = { N: 2 ** 15, r: 8, p: 3 };
const SALT_BYTES = 16;
const KEY_BYTES = 64;
// Node's default memory cap (32 MiB) is just below what these settings need.
const MAX_MEMORY = 64 * 1024 * 1024;

type Settings = typeof SETTINGS;

function derive(password: string, salt: Buffer, settings: Settings, keyBytes: number) {
  return new Promise<Buffer>((resolve, reject) =>
    // NFKC: the same password typed on different keyboards gives the same bytes.
    scrypt(
      password.normalize("NFKC"),
      salt,
      keyBytes,
      { ...settings, maxmem: MAX_MEMORY },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await derive(password, salt, SETTINGS, KEY_BYTES);
  const { N, r, p } = SETTINGS;
  return ["scrypt", N, r, p, salt.toString("base64"), key.toString("base64")].join("$");
}

/** False for a wrong password or a hash this module didn't produce. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, N, r, p, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;

  const expected = Buffer.from(hash, "base64");
  const actual = await derive(
    password,
    Buffer.from(salt, "base64"),
    { N: Number(N), r: Number(r), p: Number(p) },
    expected.length,
  );
  // Constant-time comparison: response time doesn't reveal how much of the hash matched.
  return timingSafeEqual(actual, expected);
}

// No 0/O, 1/l/I: easy to read out or copy from a screen without mistakes.
const TEMP_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/**
 * A one-time password for a new account, e.g. "k7pm-x3qa-9tdw" (about 59 bits of
 * randomness). Shown once to staff and never stored in readable form.
 */
export function generateTemporaryPassword(): string {
  const chars = Array.from({ length: 12 }, () => TEMP_ALPHABET[randomInt(TEMP_ALPHABET.length)]);
  return [0, 4, 8].map((i) => chars.slice(i, i + 4).join("")).join("-");
}
