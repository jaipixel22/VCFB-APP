(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.VCFPin = factory();
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const MIN_LENGTH = 4;
  const MAX_LENGTH = 12;

  function isValidPin(pin) {
    return typeof pin === "string" && /^\d{4,12}$/.test(pin);
  }

  function pinPayload(salt, pin) {
    return `${salt}:${pin}`;
  }

  function isValidRecord(record) {
    if (!record || typeof record !== "object") return false;
    if (typeof record.salt !== "string" || record.salt.length < 16) return false;
    if (typeof record.hash !== "string" || record.hash.length < 32) return false;
    if (record.length == null) return true;
    return Number.isInteger(record.length) && record.length >= MIN_LENGTH && record.length <= MAX_LENGTH;
  }

  function normalizeRecord(record) {
    if (!isValidRecord(record)) return null;
    return {
      v: 2,
      salt: record.salt,
      hash: record.hash,
      length: record.length == null ? null : Number(record.length),
      updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : null,
    };
  }

  return {
    MAX_LENGTH,
    MIN_LENGTH,
    isValidPin,
    isValidRecord,
    normalizeRecord,
    pinPayload,
  };
});
