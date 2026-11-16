import "server-only";
import { decryptSecret, encryptSecret, parseEncryptionKey } from "../security/crypto.js";

// Access tokens never leave the server: they are encrypted before storage and
// only decrypted inside the sync job, immediately before calling GitHub.

function key() {
  return parseEncryptionKey(process.env.TOKEN_ENCRYPTION_KEY);
}

export function encryptAccessToken(token) {
  return encryptSecret(token, key());
}

export function decryptAccessToken(payload) {
  return decryptSecret(payload, key());
}
