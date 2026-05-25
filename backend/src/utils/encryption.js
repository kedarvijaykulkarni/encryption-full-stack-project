/**
 * AES-256-GCM server-side encryption utilities.
 *
 * The key is a 32-byte (256-bit) value loaded from the ENCRYPTION_KEY
 * environment variable as a 64-character hex string.  It is validated at
 * startup so a misconfigured deployment fails fast rather than silently
 * storing unprotected data.
 */
const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;   // 96 bits – recommended for GCM
const TAG_LENGTH = 16;  // 128-bit auth tag

function loadKey() {
  const hexKey = process.env.ENCRYPTION_KEY;
  if (!hexKey || hexKey.length !== 64) {
    throw new Error(
      'ENCRYPTION_KEY must be set to exactly 64 hex characters (32 bytes / 256 bits)'
    );
  }
  return Buffer.from(hexKey, 'hex');
}

// Cache the key after first access so we validate once at startup
let _key = null;
function getKey() {
  if (!_key) _key = loadKey();
  return _key;
}

/**
 * Encrypt plaintext with AES-256-GCM.
 * Returns { encryptedContent, iv, authTag } – all hex strings.
 */
function encrypt(plaintext) {
  const key = getKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });

  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);

  return {
    encryptedContent: encrypted.toString('hex'),
    iv: iv.toString('hex'),
    authTag: cipher.getAuthTag().toString('hex'),
  };
}

/**
 * Decrypt a { encryptedContent, iv, authTag } record produced by encrypt().
 * Throws if the auth tag is invalid (tampered ciphertext or wrong key).
 */
function decrypt({ encryptedContent, iv, authTag }) {
  const key = getKey();
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    key,
    Buffer.from(iv, 'hex'),
    { authTagLength: TAG_LENGTH }
  );
  decipher.setAuthTag(Buffer.from(authTag, 'hex'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedContent, 'hex')),
    decipher.final(),
  ]);

  return decrypted.toString('utf8');
}

module.exports = { encrypt, decrypt };
