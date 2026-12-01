import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";

const DATA_KEY = "vcf_data_key";
const PIN_SALT = "vcf_pin_salt";
const PIN_HASH = "vcf_pin_hash";
const STORE_OPTIONS = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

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
  return Boolean(await SecureStore.getItemAsync(DATA_KEY, STORE_OPTIONS));
}

async function enableEncryption() {
  const key = await Crypto.AESEncryptionKey.generate();
  await SecureStore.setItemAsync(DATA_KEY, await key.encoded("base64"), STORE_OPTIONS);
  return key;
}

async function disableEncryption() {
  await SecureStore.deleteItemAsync(DATA_KEY, STORE_OPTIONS);
}

async function getDataKey() {
  const encoded = await SecureStore.getItemAsync(DATA_KEY, STORE_OPTIONS);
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

async function hasPin() {
  return Boolean(await SecureStore.getItemAsync(PIN_HASH, STORE_OPTIONS));
}

async function setupPin(pin) {
  if (!/^\d{4,12}$/.test(String(pin || ""))) throw new Error("El PIN debe tener entre 4 y 12 dígitos.");
  const salt = bytesToHex(await Crypto.getRandomBytesAsync(16));
  const hash = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${pin}`,
    { encoding: Crypto.CryptoEncoding.HEX },
  );
  await SecureStore.setItemAsync(PIN_SALT, salt, STORE_OPTIONS);
  await SecureStore.setItemAsync(PIN_HASH, hash, STORE_OPTIONS);
}

async function verifyPin(pin) {
  const salt = await SecureStore.getItemAsync(PIN_SALT, STORE_OPTIONS);
  const hash = await SecureStore.getItemAsync(PIN_HASH, STORE_OPTIONS);
  if (!salt || !hash) return false;
  const candidate = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${pin}`,
    { encoding: Crypto.CryptoEncoding.HEX },
  );
  return candidate === hash;
}

async function removePin() {
  await SecureStore.deleteItemAsync(PIN_SALT, STORE_OPTIONS);
  await SecureStore.deleteItemAsync(PIN_HASH, STORE_OPTIONS);
}

module.exports = {
  decryptState,
  disableEncryption,
  enableEncryption,
  encryptState,
  getDataKey,
  hasPin,
  isEncryptionEnabled,
  removePin,
  setupPin,
  verifyPin,
};
