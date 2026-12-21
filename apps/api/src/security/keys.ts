import { randomBytes } from "node:crypto";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";
import { parseKey } from "./crypto.ts";

/**
 * Finds the key that seals personal and health text.
 *
 * - DATA_ENCRYPTION_KEY wins when set (base64 of 32 random bytes). Keep it in
 *   the host's secret store or a key manager, never in the repo, and never
 *   next to the database backups.
 * - In production it is required.
 * - On a developer's machine, a key file is made next to the database the
 *   first time (readable by its owner only), so `npm run dev` just works.
 */
export function loadDataKey(options: {
  databaseFile: string;
  envKey?: string;
  production: boolean;
  warn?: (message: string) => void;
}): Buffer {
  if (options.envKey) return parseKey(options.envKey);
  if (options.production)
    throw new Error(
      "DATA_ENCRYPTION_KEY is required in production (base64 of 32 random bytes: openssl rand -base64 32).",
    );
  if (options.databaseFile === ":memory:") return randomBytes(32);
  const keyFile = `${options.databaseFile}.key`;
  if (!existsSync(keyFile)) {
    // On a fresh checkout the data folder doesn't exist yet.
    mkdirSync(dirname(keyFile), { recursive: true });
    writeFileSync(keyFile, randomBytes(32).toString("base64") + "\n", {
      mode: 0o600,
    });
    options.warn?.(
      `Made a development encryption key at ${keyFile}. For a real server, set DATA_ENCRYPTION_KEY instead.`,
    );
  }
  chmodSync(keyFile, 0o600);
  return parseKey(readFileSync(keyFile, "utf8"));
}
