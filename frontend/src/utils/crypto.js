/**
 * Client-side AES-GCM encryption / decryption using the Web Crypto API.
 *
 * Encryption key is derived from the user's password and email using PBKDF2
 * so it is deterministic across sessions without ever being sent to the server.
 * The derived CryptoKey is held only in memory inside AuthContext.
 */

const PBKDF2_ITERATIONS = 200_000;
const KEY_LENGTH_BITS = 256;

/**
 * Derive a CryptoKey from a password + email (used as salt material).
 * Returns a CryptoKey suitable for AES-GCM encrypt/decrypt.
 */
export async function deriveKey(password, email) {
  const enc = new TextEncoder();

  // Import the password as raw key material
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  // Salt = SHA-256 of the email so it is domain-separated per user
  const emailHash = await crypto.subtle.digest('SHA-256', enc.encode(email.toLowerCase()));

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: emailHash,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: KEY_LENGTH_BITS },
    false,      // not extractable
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt plaintext string with AES-GCM.
 * Returns { encryptedBody, clientIv, clientAuthTag } – all base64 strings.
 */
export async function encryptNote(plaintext, cryptoKey) {
  const enc = new TextEncoder();
  const iv = crypto.getRandomValues(new Uint8Array(12)); // 96-bit IV

  // AES-GCM returns ciphertext with the 16-byte auth tag appended
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    cryptoKey,
    enc.encode(plaintext)
  );

  // Split ciphertext and auth tag
  const cipherBytes = new Uint8Array(cipherBuffer);
  const authTagOffset = cipherBytes.length - 16;
  const ciphertext = cipherBytes.slice(0, authTagOffset);
  const authTag = cipherBytes.slice(authTagOffset);

  return {
    encryptedBody: bufToBase64(ciphertext),
    clientIv: bufToBase64(iv),
    clientAuthTag: bufToBase64(authTag),
  };
}

/**
 * Decrypt a note payload returned by the server.
 * { encryptedBody, clientIv, clientAuthTag } → plaintext string
 */
export async function decryptNote({ encryptedBody, clientIv, clientAuthTag }, cryptoKey) {
  const ciphertext = base64ToBuf(encryptedBody);
  const authTag = base64ToBuf(clientAuthTag);
  const iv = base64ToBuf(clientIv);

  // Reassemble the AES-GCM ciphertext+tag buffer that SubtleCrypto expects
  const combined = new Uint8Array(ciphertext.length + authTag.length);
  combined.set(ciphertext, 0);
  combined.set(authTag, ciphertext.length);

  const plaintextBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    cryptoKey,
    combined
  );

  return new TextDecoder().decode(plaintextBuffer);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function bufToBase64(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)));
}

function base64ToBuf(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
