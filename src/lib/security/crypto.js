// Cryptographic helpers built on node:crypto (no third-party code).
//
// - OAuth access tokens are encrypted at rest with AES-256-GCM using
//   TOKEN_ENCRYPTION_KEY (32 random bytes, base64). Every value gets a fresh
//   12-byte IV; the auth tag detects tampering.
// - Session tokens are random 32-byte values. Only their SHA-256 hash is
//   stored, so a database leak does not reveal usable session cookies.

import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";

const VERSION = "v1";

export function parseEncryptionKey(raw) {
  if (!raw || typeof raw !== "string") {
    throw new Error("TOKEN_ENCRYPTION_KEY is not set.");
  }
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) {
    throw new Error("TOKEN_ENCRYPTION_KEY must be 32 bytes encoded as base64.");
  }
  return key;
}

export function encryptSecret(plaintext, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString("base64url"), tag.toString("base64url"), encrypted.toString("base64url")].join(":");
}

export function decryptSecret(payload, key) {
  const [version, iv, tag, data] = String(payload).split(":");
  if (version !== VERSION || !iv || !tag || !data) throw new Error("Malformed encrypted value.");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}

export function generateToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

export function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
}
