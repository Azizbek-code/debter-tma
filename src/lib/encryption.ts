import { openDB, IDBPDatabase } from 'idb';
import './telegram'; // Imports Window.Telegram type declaration

const DB_NAME = 'debter-encryption';
const DB_VERSION = 1;
const STORE_NAME = 'keys';

// ─── Types ────────────────────────────────────────────────────────────────────

interface EncryptedPayload {
  encrypted: string;
  iv: string;
}

interface TransactionData {
  customer_name: string;
  amount: number;
  description?: string;
}

interface StoredKeys {
  publicKey: JsonWebKey;
  privateKey: JsonWebKey;
}

interface ServerKeysResponse {
  data: {
    public_key_jwk: JsonWebKey;
    encrypted_private_key: string;
    key_version: number;
  };
}

// ─── IndexedDB Helpers ────────────────────────────────────────────────────────

async function getDB(): Promise<IDBPDatabase> {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    },
  });
}

// ─── Key Generation ───────────────────────────────────────────────────────────

/**
 * Generate an RSA-OAEP key pair for key exchange.
 * Public key encrypts data keys; private key decrypts them.
 */
export async function generateKeyPair(): Promise<{ publicKey: JsonWebKey; privateKey: JsonWebKey }> {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['encrypt', 'decrypt']
  );

  const publicKey = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const privateKey = await crypto.subtle.exportKey('jwk', keyPair.privateKey);

  return { publicKey, privateKey };
}

/**
 * Generate a random AES-GCM 256-bit data encryption key.
 */
export async function generateDataKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

// ─── Data Encryption / Decryption ─────────────────────────────────────────────

/**
 * Encrypt plaintext string using AES-GCM with the provided key.
 * Returns base64 encoded ciphertext and IV.
 */
export async function encryptData(data: string, key: CryptoKey): Promise<EncryptedPayload> {
  const encoder = new TextEncoder();
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(data)
  );

  return {
    encrypted: bufferToBase64(ciphertext),
    iv: bufferToBase64(iv),
  };
}

/**
 * Decrypt AES-GCM encrypted data back to plaintext.
 */
export async function decryptData(encrypted: string, iv: string, key: CryptoKey): Promise<string> {
  const decoder = new TextDecoder();

  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBuffer(iv) },
    key,
    base64ToBuffer(encrypted)
  );

  return decoder.decode(plaintext);
}

// ─── Key Export / Import ──────────────────────────────────────────────────────

/**
 * Export an AES CryptoKey to base64 string.
 */
export async function exportKey(key: CryptoKey): Promise<string> {
  const raw = await crypto.subtle.exportKey('raw', key);
  return bufferToBase64(raw);
}

/**
 * Import a base64-encoded raw key as an AES-GCM CryptoKey.
 */
export async function importKey(keyData: string): Promise<CryptoKey> {
  const raw = base64ToBuffer(keyData);
  return crypto.subtle.importKey(
    'raw',
    raw,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

// ─── Recovery: Passphrase-based Key Protection ────────────────────────────────

/**
 * Derive an AES-256 key from a passphrase using PBKDF2 (100,000 iterations).
 */
async function deriveKeyFromPassphrase(passphrase: string, salt: ArrayBuffer | Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt instanceof Uint8Array ? salt.buffer as ArrayBuffer : salt,
      iterations: 100000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt a private key (JWK) with a user-provided passphrase.
 * Returns a base64-encoded blob containing salt + iv + ciphertext.
 */
export async function encryptPrivateKey(privateKey: JsonWebKey, passphrase: string): Promise<string> {
  const encoder = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const derivedKey = await deriveKeyFromPassphrase(passphrase, salt);

  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    derivedKey,
    encoder.encode(JSON.stringify(privateKey))
  );

  // Pack: salt (16) + iv (12) + ciphertext
  const packed = new Uint8Array(salt.length + iv.length + new Uint8Array(ciphertext).length);
  packed.set(salt, 0);
  packed.set(iv, salt.length);
  packed.set(new Uint8Array(ciphertext), salt.length + iv.length);

  return bufferToBase64(packed);
}

/**
 * Decrypt a private key (JWK) from a passphrase-protected blob.
 */
export async function decryptPrivateKey(encryptedBlob: string, passphrase: string): Promise<JsonWebKey> {
  const packed = new Uint8Array(base64ToBuffer(encryptedBlob));

  const salt = packed.slice(0, 16);
  const iv = packed.slice(16, 28);
  const ciphertext = packed.slice(28);

  const derivedKey = await deriveKeyFromPassphrase(passphrase, salt.buffer as ArrayBuffer);

  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    derivedKey,
    ciphertext.buffer as ArrayBuffer
  );

  const decoder = new TextDecoder();
  return JSON.parse(decoder.decode(plaintext)) as JsonWebKey;
}

// ─── Local Key Storage (IndexedDB) ───────────────────────────────────────────

/**
 * Save the key pair to IndexedDB.
 */
export async function saveKeysLocally(publicKey: JsonWebKey, privateKey: JsonWebKey): Promise<void> {
  const db = await getDB();
  await db.put(STORE_NAME, { publicKey, privateKey }, 'userKeys');
}

/**
 * Retrieve the key pair from IndexedDB.
 */
export async function getLocalKeys(): Promise<StoredKeys | null> {
  const db = await getDB();
  const result = await db.get(STORE_NAME, 'userKeys');
  return result ?? null;
}

/**
 * Remove locally stored keys from IndexedDB.
 */
export async function clearLocalKeys(): Promise<void> {
  const db = await getDB();
  await db.delete(STORE_NAME, 'userKeys');
}

// ─── Server Sync ──────────────────────────────────────────────────────────────

/**
 * Generate a new key pair, store locally, encrypt private key with passphrase,
 * and upload to the server.
 */
export async function registerKeys(passphrase: string): Promise<void> {
  const { publicKey, privateKey } = await generateKeyPair();

  // Store locally first
  await saveKeysLocally(publicKey, privateKey);

  // Encrypt private key with passphrase for server-side recovery
  const encryptedPrivateKey = await encryptPrivateKey(privateKey, passphrase);

  const apiBase = import.meta.env.VITE_API_URL || '/api';
  await fetch(`${apiBase}/encryption/keys`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `tma ${window.Telegram?.WebApp?.initData || ''}`,
    },
    body: JSON.stringify({
      public_key_jwk: publicKey,
      encrypted_private_key: encryptedPrivateKey,
    }),
  }).then((res) => {
    if (!res.ok) throw new Error('Kalitlarni serverga yuklashda xatolik');
  });
}

/**
 * Download encrypted private key from server, decrypt with passphrase,
 * and store locally.
 */
export async function recoverKeys(passphrase: string): Promise<void> {
  const apiBase = import.meta.env.VITE_API_URL || '/api';
  const response = await fetch(`${apiBase}/encryption/keys/recover`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `tma ${window.Telegram?.WebApp?.initData || ''}`,
    },
  });

  if (!response.ok) {
    throw new Error('Kalitlarni tiklashda xatolik');
  }

  const { data } = (await response.json()) as ServerKeysResponse;

  // Decrypt private key using passphrase
  const privateKey = await decryptPrivateKey(data.encrypted_private_key, passphrase);

  // Store both keys locally
  await saveKeysLocally(data.public_key_jwk, privateKey);
}

// ─── RSA-OAEP Helpers ────────────────────────────────────────────────────────

/**
 * Import a JWK public key as a CryptoKey for RSA-OAEP operations.
 */
async function importRsaPublicKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['encrypt']
  );
}

/**
 * Import a JWK private key as a CryptoKey for RSA-OAEP operations.
 */
async function importRsaPrivateKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['decrypt']
  );
}

/**
 * Encrypt an AES data key with an RSA-OAEP public key.
 * Returns a base64-encoded encrypted key.
 */
async function encryptDataKey(dataKey: CryptoKey, rsaPublicKey: CryptoKey): Promise<string> {
  const rawKey = await crypto.subtle.exportKey('raw', dataKey);
  const encrypted = await crypto.subtle.encrypt(
    { name: 'RSA-OAEP' },
    rsaPublicKey,
    rawKey
  );
  return bufferToBase64(encrypted);
}

/**
 * Decrypt an RSA-OAEP encrypted AES data key.
 * Returns an AES-GCM CryptoKey ready for data decryption.
 */
async function decryptDataKey(encryptedKeyB64: string, rsaPrivateKey: CryptoKey): Promise<CryptoKey> {
  const raw = await crypto.subtle.decrypt(
    { name: 'RSA-OAEP' },
    rsaPrivateKey,
    base64ToBuffer(encryptedKeyB64)
  );
  return crypto.subtle.importKey(
    'raw',
    raw,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

// ─── Transaction Encryption Helpers ───────────────────────────────────────────

/**
 * Encrypt transaction data (customer_name, amount, description) before
 * sending to the server. Uses a fresh AES-GCM data key for each transaction,
 * which is then wrapped with the user's RSA-OAEP public key.
 *
 * Blob format: base64(encryptedAesKey).base64(ciphertext)
 * The server cannot decrypt without the RSA private key.
 */
export async function encryptTransaction(data: TransactionData): Promise<{ encrypted_blob: string; iv: string }> {
  const keys = await getLocalKeys();
  if (!keys) {
    throw new Error('Shifrlash kalitlari topilmadi. Iltimos, kalitlarni o\'rnating.');
  }

  const rsaPublicKey = await importRsaPublicKey(keys.publicKey);
  const dataKey = await generateDataKey();
  const payload = JSON.stringify(data);
  const { encrypted, iv } = await encryptData(payload, dataKey);

  // Wrap the AES data key with the RSA public key (RSA-OAEP)
  const encryptedKey = await encryptDataKey(dataKey, rsaPublicKey);

  return {
    encrypted_blob: `${encryptedKey}.${encrypted}`,
    iv,
  };
}

/**
 * Decrypt a transaction blob back to structured data.
 * Unwraps the AES data key using the user's RSA-OAEP private key,
 * then decrypts the payload with AES-GCM.
 */
export async function decryptTransaction(blob: string, iv: string): Promise<TransactionData> {
  const [encryptedKeyB64, encrypted] = blob.split('.');
  if (!encryptedKeyB64 || !encrypted) {
    throw new Error('Noto\'g\'ri shifrlangan format');
  }

  const keys = await getLocalKeys();
  if (!keys) {
    throw new Error('Shifrlash kalitlari topilmadi');
  }

  const rsaPrivateKey = await importRsaPrivateKey(keys.privateKey);
  const dataKey = await decryptDataKey(encryptedKeyB64, rsaPrivateKey);
  const plaintext = await decryptData(encrypted, iv, dataKey);

  return JSON.parse(plaintext) as TransactionData;
}

// ─── Utility Helpers ──────────────────────────────────────────────────────────

function bufferToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}
