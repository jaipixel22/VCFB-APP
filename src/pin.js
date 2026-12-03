(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.VCFPin = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const MIN_LENGTH = 6;
  const LEGACY_MIN_LENGTH = 4;
  const MAX_LENGTH = 12;
  const DEFAULT_ITERATIONS = 100000;
  const MAX_ITERATIONS = 600000;
  const MAX_FAILED_ATTEMPTS = 5;
  const LOCKOUT_BASE_MS = 30000;

  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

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

  function bytesToHex(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i += 1) {
      out += bytes[i].toString(16).padStart(2, "0");
    }
    return out;
  }

  function sha256Bytes(data) {
    const msg = data instanceof Uint8Array ? data : utf8ToBytes(data);
    const len = msg.length;
    const bitLenHi = Math.floor((len * 8) / 0x100000000);
    const bitLenLo = (len * 8) >>> 0;
    const paddedLen = Math.ceil((len + 9) / 64) * 64;
    const padded = new Uint8Array(paddedLen);
    padded.set(msg);
    padded[len] = 0x80;
    const view = new DataView(padded.buffer);
    view.setUint32(paddedLen - 8, bitLenHi, false);
    view.setUint32(paddedLen - 4, bitLenLo, false);

    let h0 = 0x6a09e667;
    let h1 = 0xbb67ae85;
    let h2 = 0x3c6ef372;
    let h3 = 0xa54ff53a;
    let h4 = 0x510e527f;
    let h5 = 0x9b05688c;
    let h6 = 0x1f83d9ab;
    let h7 = 0x5be0cd19;
    const w = new Uint32Array(64);

    for (let offset = 0; offset < paddedLen; offset += 64) {
      for (let i = 0; i < 16; i += 1) {
        w[i] = view.getUint32(offset + i * 4, false);
      }
      for (let i = 16; i < 64; i += 1) {
        const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
        const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }

      let a = h0;
      let b = h1;
      let c = h2;
      let d = h3;
      let e = h4;
      let f = h5;
      let g = h6;
      let h = h7;

      for (let i = 0; i < 64; i += 1) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;

        h = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }

      h0 = (h0 + a) >>> 0;
      h1 = (h1 + b) >>> 0;
      h2 = (h2 + c) >>> 0;
      h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0;
      h5 = (h5 + f) >>> 0;
      h6 = (h6 + g) >>> 0;
      h7 = (h7 + h) >>> 0;
    }

    const out = new Uint8Array(32);
    const outView = new DataView(out.buffer);
    outView.setUint32(0, h0, false);
    outView.setUint32(4, h1, false);
    outView.setUint32(8, h2, false);
    outView.setUint32(12, h3, false);
    outView.setUint32(16, h4, false);
    outView.setUint32(20, h5, false);
    outView.setUint32(24, h6, false);
    outView.setUint32(28, h7, false);
    return out;
  }

  function hmacSha256(keyBytes, messageBytes) {
    const key = keyBytes.length > 64 ? sha256Bytes(keyBytes) : keyBytes;
    const ipad = new Uint8Array(64 + messageBytes.length);
    const opad = new Uint8Array(64 + 32);
    ipad.fill(0x36, 0, 64);
    opad.fill(0x5c, 0, 64);
    for (let i = 0; i < key.length; i += 1) {
      ipad[i] ^= key[i];
      opad[i] ^= key[i];
    }
    ipad.set(messageBytes, 64);
    opad.set(sha256Bytes(ipad), 64);
    return sha256Bytes(opad);
  }

  function pbkdf2Sha256(secret, salt, iterations = DEFAULT_ITERATIONS, dkLen = 32) {
    const passwordBytes = secret instanceof Uint8Array ? secret : utf8ToBytes(secret);
    const saltBytes = salt instanceof Uint8Array ? salt : utf8ToBytes(salt);
    const blocks = Math.ceil(dkLen / 32);
    const derived = new Uint8Array(blocks * 32);
    const saltBlock = new Uint8Array(saltBytes.length + 4);
    saltBlock.set(saltBytes);

    for (let blockIndex = 1; blockIndex <= blocks; blockIndex += 1) {
      saltBlock[saltBytes.length] = (blockIndex >>> 24) & 0xff;
      saltBlock[saltBytes.length + 1] = (blockIndex >>> 16) & 0xff;
      saltBlock[saltBytes.length + 2] = (blockIndex >>> 8) & 0xff;
      saltBlock[saltBytes.length + 3] = blockIndex & 0xff;

      let u = hmacSha256(passwordBytes, saltBlock);
      const t = new Uint8Array(u);
      for (let round = 1; round < iterations; round += 1) {
        u = hmacSha256(passwordBytes, u);
        for (let j = 0; j < 32; j += 1) t[j] ^= u[j];
      }
      derived.set(t, (blockIndex - 1) * 32);
    }
    return derived.slice(0, dkLen);
  }

  function isValidPin(pin) {
    return (
      typeof pin === "string" &&
      pin.length >= MIN_LENGTH &&
      pin.length <= MAX_LENGTH &&
      /^\d+$/.test(pin)
    );
  }

  function pinPayload(salt, pin) {
    return `${salt}:${pin}`;
  }

  function derivePinHash(salt, pin, iterations = DEFAULT_ITERATIONS) {
    return bytesToHex(pbkdf2Sha256(pinPayload(salt, pin), salt, iterations, 32));
  }

  function constantTimeEqual(a, b) {
    const sa = String(a || "");
    const sb = String(b || "");
    let diff = sa.length ^ sb.length;
    const len = Math.max(sa.length, sb.length);
    for (let i = 0; i < len; i += 1) {
      diff |= (sa.charCodeAt(i) || 0) ^ (sb.charCodeAt(i) || 0);
    }
    return diff === 0;
  }

  function isValidRecord(record) {
    if (!record || typeof record !== "object") return false;
    if (typeof record.salt !== "string" || record.salt.length < 16) return false;
    if (typeof record.hash !== "string" || record.hash.length < 32) return false;
    if (record.iterations != null && (!Number.isInteger(record.iterations) || record.iterations < 1000 || record.iterations > MAX_ITERATIONS)) {
      return false;
    }
    if (record.length == null) return true;
    return Number.isInteger(record.length) && record.length >= LEGACY_MIN_LENGTH && record.length <= MAX_LENGTH;
  }

  function normalizeRecord(record) {
    if (!isValidRecord(record)) return null;
    const version = Number(record.v) >= 3 && Number.isInteger(record.iterations) ? 3 : 2;
    return {
      v: version,
      salt: record.salt,
      hash: record.hash,
      iterations: version === 3 ? Number(record.iterations) : null,
      length: record.length == null ? null : Number(record.length),
      updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : null,
    };
  }

  function nextThrottleState(current, success, nowMs = Date.now()) {
    if (success) return { failures: 0, lockedUntil: 0 };
    const prevFailures = Number(current?.failures || 0);
    const failures = prevFailures + 1;
    if (failures < MAX_FAILED_ATTEMPTS) return { failures, lockedUntil: 0 };
    const exponent = Math.min(failures - MAX_FAILED_ATTEMPTS, 4);
    return {
      failures,
      lockedUntil: nowMs + LOCKOUT_BASE_MS * Math.pow(2, exponent),
    };
  }

  function remainingLockSeconds(throttle, nowMs = Date.now()) {
    const until = Number(throttle?.lockedUntil || 0);
    if (until <= nowMs) return 0;
    return Math.ceil((until - nowMs) / 1000);
  }

  return {
    DEFAULT_ITERATIONS,
    LOCKOUT_BASE_MS,
    MAX_FAILED_ATTEMPTS,
    MAX_ITERATIONS,
    MAX_LENGTH,
    MIN_LENGTH,
    constantTimeEqual,
    derivePinHash,
    isValidPin,
    isValidRecord,
    nextThrottleState,
    normalizeRecord,
    pbkdf2Sha256,
    pinPayload,
    remainingLockSeconds,
    sha256Bytes,
  };
});
