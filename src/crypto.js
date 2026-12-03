import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import * as DB from "./db.js";

const Pin = require("./pin.js");

const DATA_KEY = "vcf_data_key";
const PIN_RECORD = "vcf_pin_record";
const DB_PIN_KEY = "pin_record";
const DB_PIN_THROTTLE_KEY = "pin_throttle";
const LEGACY_PIN_SALT = "vcf_pin_salt";
const LEGACY_PIN_HASH = "vcf_pin_hash";
const BACKUP_KDF_ITERATIONS = 100000;
const MAX_BACKUP_KDF_ITERATIONS = 600000;
const BASE64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function utf8ToBytes(input) {
  const text = String(input);
  const bytes = [];
  for (let index = 0; index < text.length; index += 1) {
    let code = text.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff && index + 1 < text.length) {
      const low = text.charCodeAt(index + 1);
      if (low >= 0xdc00 && low <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (low - 0xdc00);
        index += 1;
      }
    }
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return new Uint8Array(bytes);
}

function bytesToUtf8(bytes) {
  let text = "";
  for (let index = 0; index < bytes.length;) {
    const first = bytes[index];
    index += 1;
    if (first < 0x80) {
      text += String.fromCharCode(first);
      continue;
    }
    let code = 0;
    let extra = 0;
    if ((first & 0xe0) === 0xc0) {
      code = first & 0x1f;
      extra = 1;
    } else if ((first & 0xf0) === 0xe0) {
      code = first & 0x0f;
      extra = 2;
    } else if ((first & 0xf8) === 0xf0) {
      code = first & 0x07;
      extra = 3;
    }
    for (let count = 0; count < extra && index < bytes.length; count += 1) {
      code = (code << 6) | (bytes[index] & 0x3f);
      index += 1;
    }
    if (code <= 0xffff) {
      text += String.fromCharCode(code);
    } else {
      const value = code - 0x10000;
      text += String.fromCharCode(0xd800 + (value >> 10), 0xdc00 + (value & 0x3ff));
    }
  }
  return text;
}

function bytesToHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function bytesToBase64(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const hasB1 = i + 1 < bytes.length;
    const hasB2 = i + 2 < bytes.length;
    const b1 = hasB1 ? bytes[i + 1] : 0;
    const b2 = hasB2 ? bytes[i + 2] : 0;
    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += BASE64_CHARS[(triple >> 18) & 0x3f];
    out += BASE64_CHARS[(triple >> 12) & 0x3f];
    out += hasB1 ? BASE64_CHARS[(triple >> 6) & 0x3f] : "=";
    out += hasB2 ? BASE64_CHARS[triple & 0x3f] : "=";
  }
  return out;
}

function base64ToBytes(base64) {
  const clean = String(base64 || "").replace(/[^A-Za-z0-9+/=]/g, "");
  if (!clean || clean.length % 4 !== 0) throw new Error("Base64 inválido");
  const out = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = BASE64_CHARS.indexOf(clean[i]);
    const c1 = BASE64_CHARS.indexOf(clean[i + 1]);
    const c2 = clean[i + 2] === "=" ? -1 : BASE64_CHARS.indexOf(clean[i + 2]);
    const c3 = clean[i + 3] === "=" ? -1 : BASE64_CHARS.indexOf(clean[i + 3]);
    if (c0 < 0 || c1 < 0 || (clean[i + 2] !== "=" && c2 < 0) || (clean[i + 3] !== "=" && c3 < 0)) {
      throw new Error("Base64 inválido");
    }
    const triple = (c0 << 18) | (c1 << 12) | ((c2 < 0 ? 0 : c2) << 6) | (c3 < 0 ? 0 : c3);
    out.push((triple >> 16) & 0xff);
    if (c2 >= 0) out.push((triple >> 8) & 0xff);
    if (c3 >= 0) out.push(triple & 0xff);
  }
  return new Uint8Array(out);
}

export async function isEncryptionEnabled() {
  try {
    return Boolean(await SecureStore.getItemAsync(DATA_KEY));
  } catch (error) {
    return false;
  }
}

export async function createEncryptionKey() {
  return Crypto.AESEncryptionKey.generate();
}

export async function saveDataKey(key) {
  await SecureStore.setItemAsync(DATA_KEY, await key.encoded("base64"));
}

export async function enableEncryption() {
  const key = await createEncryptionKey();
  await saveDataKey(key);
  return key;
}

export async function disableEncryption() {
  try {
    await SecureStore.deleteItemAsync(DATA_KEY);
  } catch (error) {
    // Si el almacén seguro no está disponible, no hay clave que borrar.
  }
}

export async function getDataKey() {
  const encoded = await SecureStore.getItemAsync(DATA_KEY);
  if (!encoded) return null;
  return Crypto.AESEncryptionKey.import(encoded, "base64");
}

export async function encryptStateWithKey(state, key) {
  if (!key) return { version: 1, ...state };
  const sealed = await Crypto.aesEncryptAsync(utf8ToBytes(JSON.stringify(state)), key);
  return { version: 2, encrypted: true, data: await sealed.combined("base64") };
}

export async function encryptState(state) {
  const key = await getDataKey();
  return encryptStateWithKey(state, key);
}

export async function decryptState(envelope) {
  if (!envelope || !envelope.encrypted) return envelope;
  const key = await getDataKey();
  if (!key) throw new Error("No hay clave local");
  const sealed = Crypto.AESSealedData.fromCombined(envelope.data, { ivLength: 12, tagLength: 16 });
  const plain = await Crypto.aesDecryptAsync(sealed, key, { output: "bytes" });
  return JSON.parse(bytesToUtf8(plain));
}

export async function encryptBackupWithPassword(payload, password) {
  const secret = String(password || "");
  if (secret.length < 4) throw new Error("La contraseña debe tener al menos 4 caracteres.");
  const salt = await Crypto.getRandomBytesAsync(16);
  const keyBytes = Pin.pbkdf2Sha256(secret, salt, BACKUP_KDF_ITERATIONS, 32);
  const key = await Crypto.AESEncryptionKey.import(bytesToBase64(keyBytes), "base64");
  const sealed = await Crypto.aesEncryptAsync(utf8ToBytes(JSON.stringify(payload)), key);
  return {
    app: "victory-box-expo",
    version: 2,
    encrypted: true,
    kdf: "pbkdf2-sha256",
    iterations: BACKUP_KDF_ITERATIONS,
    salt: bytesToBase64(salt),
    exportedAt: new Date().toISOString(),
    data: await sealed.combined("base64"),
  };
}

export async function decryptBackupWithPassword(envelope, password) {
  if (!envelope || !envelope.encrypted || !envelope.salt || !envelope.data) {
    throw new Error("Respaldo cifrado inválido.");
  }
  const secret = String(password || "");
  if (!secret) throw new Error("Ingresa la contraseña del respaldo.");
  const salt = base64ToBytes(envelope.salt);
  const iterations = Math.min(MAX_BACKUP_KDF_ITERATIONS, Math.max(1000, Number(envelope.iterations) || BACKUP_KDF_ITERATIONS));
  const keyBytes = Pin.pbkdf2Sha256(secret, salt, iterations, 32);
  const key = await Crypto.AESEncryptionKey.import(bytesToBase64(keyBytes), "base64");
  const sealed = Crypto.AESSealedData.fromCombined(envelope.data, { ivLength: 12, tagLength: 16 });
  const plain = await Crypto.aesDecryptAsync(sealed, key, { output: "bytes" });
  return JSON.parse(bytesToUtf8(plain));
}

function parseRecord(raw) {
  if (!raw) return null;
  try {
    return Pin.normalizeRecord(JSON.parse(raw));
  } catch (error) {
    return null;
  }
}

async function readSecureRecord() {
  try {
    return parseRecord(await SecureStore.getItemAsync(PIN_RECORD));
  } catch (error) {
    return null;
  }
}

async function readDatabaseRecord() {
  try {
    return parseRecord(await DB.getSetting(DB_PIN_KEY));
  } catch (error) {
    return null;
  }
}

async function persistRecord(record) {
  const raw = JSON.stringify(record);
  try {
    await SecureStore.setItemAsync(PIN_RECORD, raw);
  } catch (error) {
    throw new Error("No se pudo guardar el PIN en este teléfono.");
  }
  await DB.deleteSetting(DB_PIN_KEY).catch(() => {});
  return record;
}

async function migrateLegacyRecord() {
  try {
    const [salt, hash] = await Promise.all([
      SecureStore.getItemAsync(LEGACY_PIN_SALT),
      SecureStore.getItemAsync(LEGACY_PIN_HASH),
    ]);
    if (!salt || !hash) return null;
    const record = Pin.normalizeRecord({ v: 2, salt, hash, length: null });
    if (!record) return null;
    await persistRecord(record);
    return record;
  } catch (error) {
    return null;
  }
}

async function getPinRecord() {
  const secure = await readSecureRecord();
  if (secure) {
    await DB.deleteSetting(DB_PIN_KEY).catch(() => {});
    return secure;
  }
  const stored = await readDatabaseRecord();
  if (stored) {
    try {
      await SecureStore.setItemAsync(PIN_RECORD, JSON.stringify(stored));
      await DB.deleteSetting(DB_PIN_KEY);
    } catch (error) {
      // Si el almacén seguro falla, se sigue usando el registro heredado.
    }
    return stored;
  }
  return migrateLegacyRecord();
}

export async function hasPin() {
  return Boolean(await getPinRecord());
}

export async function getPinLength() {
  const record = await getPinRecord();
  return record && record.length ? record.length : null;
}

async function readThrottle() {
  try {
    const raw = await DB.getSetting(DB_PIN_THROTTLE_KEY);
    return raw ? JSON.parse(raw) : { failures: 0, lockedUntil: 0 };
  } catch (error) {
    return { failures: 0, lockedUntil: 0 };
  }
}

async function writeThrottle(throttle) {
  try {
    if (!throttle || (!throttle.failures && !throttle.lockedUntil)) {
      await DB.deleteSetting(DB_PIN_THROTTLE_KEY);
    } else {
      await DB.setSetting(DB_PIN_THROTTLE_KEY, JSON.stringify(throttle));
    }
  } catch (error) {
    // No bloquear desbloqueo si no se puede persistir el contador.
  }
}

export async function getPinLockoutSeconds() {
  const throttle = await readThrottle();
  return Pin.remainingLockSeconds(throttle);
}

export async function setupPin(pin) {
  const value = String(pin || "");
  if (!Pin.isValidPin(value)) throw new Error("El PIN debe tener entre 6 y 12 dígitos.");
  const salt = bytesToHex(await Crypto.getRandomBytesAsync(16));
  const iterations = Pin.DEFAULT_ITERATIONS;
  const hash = Pin.derivePinHash(salt, value, iterations);
  await persistRecord({
    v: 3,
    salt,
    hash,
    iterations,
    length: value.length,
    updatedAt: new Date().toISOString(),
  });
  await Promise.allSettled([
    SecureStore.deleteItemAsync(LEGACY_PIN_SALT),
    SecureStore.deleteItemAsync(LEGACY_PIN_HASH),
    writeThrottle({ failures: 0, lockedUntil: 0 }),
  ]);
}

export async function verifyPinDetailed(pin) {
  const throttle = await readThrottle();
  const lockedSeconds = Pin.remainingLockSeconds(throttle);
  if (lockedSeconds > 0) {
    return { ok: false, lockedSeconds, attemptsLeft: 0 };
  }

  const record = await getPinRecord();
  if (!record) return { ok: false, lockedSeconds: 0, attemptsLeft: 0 };

  let ok = false;
  const value = String(pin || "");
  try {
    if (record.v >= 3 && record.iterations) {
      const candidate = Pin.derivePinHash(record.salt, value, record.iterations);
      ok = Pin.constantTimeEqual(candidate, record.hash);
      if (ok && record.iterations < Pin.DEFAULT_ITERATIONS) {
        const salt = bytesToHex(await Crypto.getRandomBytesAsync(16));
        const iterations = Pin.DEFAULT_ITERATIONS;
        await persistRecord({
          v: 3,
          salt,
          hash: Pin.derivePinHash(salt, value, iterations),
          iterations,
          length: value.length,
          updatedAt: new Date().toISOString(),
        }).catch(() => {});
      }
    } else {
      const candidate = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        Pin.pinPayload(record.salt, value),
        { encoding: Crypto.CryptoEncoding.HEX },
      );
      ok = Pin.constantTimeEqual(candidate, record.hash);
      if (ok) {
        // Actualiza automáticamente registros heredados (v2) a PBKDF2-HMAC-SHA256 (v3).
        const salt = bytesToHex(await Crypto.getRandomBytesAsync(16));
        const iterations = Pin.DEFAULT_ITERATIONS;
        await persistRecord({
          v: 3,
          salt,
          hash: Pin.derivePinHash(salt, value, iterations),
          iterations,
          length: value.length,
          updatedAt: new Date().toISOString(),
        }).catch(() => {});
      }
    }
  } catch (error) {
    ok = false;
  }

  const nextThrottle = Pin.nextThrottleState(throttle, ok);
  await writeThrottle(nextThrottle);
  const nextLocked = Pin.remainingLockSeconds(nextThrottle);
  const attemptsLeft = Math.max(0, Pin.MAX_FAILED_ATTEMPTS - (nextThrottle.failures || 0));
  return { ok, lockedSeconds: nextLocked, attemptsLeft };
}

export async function verifyPin(pin) {
  const result = await verifyPinDetailed(pin);
  return result.ok;
}

export async function removePin() {
  await Promise.allSettled([
    SecureStore.deleteItemAsync(PIN_RECORD),
    SecureStore.deleteItemAsync(LEGACY_PIN_SALT),
    SecureStore.deleteItemAsync(LEGACY_PIN_HASH),
    DB.deleteSetting(DB_PIN_KEY),
    DB.deleteSetting(DB_PIN_THROTTLE_KEY),
  ]);
}
