import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  hkdfSync,
  randomBytes,
} from "node:crypto";

/**
 * Field encryption for health and personal data at rest.
 *
 * Free-text fields (names, emails, what someone ate, a doctor's note, the
 * age/height/weight behind a goal) are sealed with AES-256-GCM before they
 * reach the database, so a copied database file or backup doesn't show them.
 * Numbers that the server adds up (calories, grams) stay readable so daily
 * totals still work; disk encryption on the host covers those.
 *
 * Emails also get a keyed hash (HMAC-SHA256) so sign-in can look an account
 * up without storing the email in the clear.
 */

const PREFIX = "enc:v1:";

export type FieldCipher = {
  seal(value: string): string;
  /** Reads a sealed value. Values written before encryption pass through. */
  open(value: unknown): string;
  /** Keyed hash of an email, for lookups. */
  emailIndex(email: string): string;
};

export const isSealed = (value: unknown) =>
  typeof value === "string" && value.startsWith(PREFIX);

/** Reads a 32-byte key given as base64 (`openssl rand -base64 32`). */
export function parseKey(base64: string): Buffer {
  const key = Buffer.from(base64.trim(), "base64");
  if (key.length !== 32)
    throw new Error(
      "DATA_ENCRYPTION_KEY must be 32 random bytes in base64 (try: openssl rand -base64 32).",
    );
  return key;
}

export function fieldCipher(masterKey: Buffer): FieldCipher {
  // Separate keys for sealing and for the email index, both from one secret.
  const derive = (info: string) =>
    Buffer.from(hkdfSync("sha256", masterKey, Buffer.alloc(0), info, 32));
  const sealKey = derive("360fitness fields v1");
  const indexKey = derive("360fitness email index v1");

  return {
    seal(value) {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", sealKey, iv);
      const body = Buffer.concat([
        cipher.update(value, "utf8"),
        cipher.final(),
      ]);
      return (
        PREFIX +
        [iv, cipher.getAuthTag(), body]
          .map((b) => b.toString("base64url"))
          .join(".")
      );
    },
    open(value) {
      const text = String(value);
      if (!text.startsWith(PREFIX)) return text;
      const [iv, tag, body] = text
        .slice(PREFIX.length)
        .split(".")
        .map((part) => Buffer.from(part, "base64url"));
      const decipher = createDecipheriv("aes-256-gcm", sealKey, iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(body), decipher.final()]).toString(
        "utf8",
      );
    },
    emailIndex(email) {
      return createHmac("sha256", indexKey)
        .update(email.trim().toLowerCase())
        .digest("hex");
    },
  };
}
