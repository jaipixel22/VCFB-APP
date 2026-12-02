import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";

const DB = require("./db.js");
const Pin = require("./pin.js");

const DATA_KEY = "vcf_data_key";
const PIN_RECORD = "vcf_pin_record";
const DB_PIN_KEY = "pin_record";
const LEGACY_PIN_SALT = "vcf_pin_salt";
const LEGACY_PIN_HASH = "vcf_pin_hash";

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

async function isEncryptionEnabled() {
  try {
    return Boolean(await SecureStore.getItemAsync(DATA_KEY));
  } catch (error) {
    return false;
  }
}

async function enableEncryption() {
  const key = await Crypto.AESEncryptionKey.generate();
  await SecureStore.setItemAsync(DATA_KEY, await key.encoded("base64"));
  return key;
}

async function disableEncryption() {
  try {
    await SecureStore.deleteItemAsync(DATA_KEY);
  } catch (error) {
    // Si el almacén seguro no está disponible, no hay clave que borrar.
  }
}

async function getDataKey() {
  const encoded = await SecureStore.getItemAsync(DATA_KEY);
  if (!encoded) return null;
  return Crypto.AESEncryptionKey.import(encoded, "base64");
}

async function encryptState(state) {
  const key = await getDataKey();
  if (!key) return { version: 1, ...state };
  const sealed = await Crypto.aesEncryptAsync(utf8ToBytes(JSON.stringify(state)), key);
  return { version: 2, encrypted: true, data: await sealed.combined("base64") };
}

async function decryptState(envelope) {
  if (!envelope || !envelope.encrypted) return envelope;
  const key = await getDataKey();
  if (!key) throw new Error("No hay clave local");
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
  let saved = false;
  try {
    await SecureStore.setItemAsync(PIN_RECORD, raw);
    saved = true;
  } catch (error) {
    // El almacén seguro puede fallar en algunos dispositivos; SQLite es el respaldo.
  }
  try {
    await DB.setSetting(DB_PIN_KEY, raw);
    saved = true;
  } catch (error) {
    // Si SQLite falla pero SecureStore guardó, el PIN sigue disponible.
  }
  if (!saved) throw new Error("No se pudo guardar el PIN en este teléfono.");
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
  if (secure) return secure;
  const stored = await readDatabaseRecord();
  if (stored) {
    try {
      await SecureStore.setItemAsync(PIN_RECORD, JSON.stringify(stored));
    } catch (error) {
      // Se puede seguir usando el registro de SQLite.
    }
    return stored;
  }
  return migrateLegacyRecord();
}

async function hasPin() {
  return Boolean(await getPinRecord());
}

async function getPinLength() {
  const record = await getPinRecord();
  return record && record.length ? record.length : null;
}

async function setupPin(pin) {
  const value = String(pin || "");
  if (!Pin.isValidPin(value)) throw new Error("El PIN debe tener entre 4 y 12 dígitos.");
  const salt = bytesToHex(await Crypto.getRandomBytesAsync(16));
  const hash = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    Pin.pinPayload(salt, value),
    { encoding: Crypto.CryptoEncoding.HEX },
  );
  await persistRecord({
    v: 2,
    salt,
    hash,
    length: value.length,
    updatedAt: new Date().toISOString(),
  });
  await Promise.allSettled([
    SecureStore.deleteItemAsync(LEGACY_PIN_SALT),
    SecureStore.deleteItemAsync(LEGACY_PIN_HASH),
  ]);
}

async function verifyPin(pin) {
  const record = await getPinRecord();
  if (!record) return false;
  try {
    const candidate = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      Pin.pinPayload(record.salt, String(pin || "")),
      { encoding: Crypto.CryptoEncoding.HEX },
    );
    return candidate === record.hash;
  } catch (error) {
    return false;
  }
}

async function removePin() {
  await Promise.allSettled([
    SecureStore.deleteItemAsync(PIN_RECORD),
    SecureStore.deleteItemAsync(LEGACY_PIN_SALT),
    SecureStore.deleteItemAsync(LEGACY_PIN_HASH),
    DB.setSetting(DB_PIN_KEY, ""),
  ]);
}

module.exports = {
  decryptState,
  disableEncryption,
  enableEncryption,
  encryptState,
  getDataKey,
  getPinLength,
  hasPin,
  isEncryptionEnabled,
  removePin,
  setupPin,
  verifyPin,
};
