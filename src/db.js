import * as SQLite from "expo-sqlite";

let databasePromise = null;

async function getDatabase() {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync("victory-box.db").then(async (database) => {
      await database.execAsync(`
        CREATE TABLE IF NOT EXISTS app_state (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS app_settings (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
      `);
      return database;
    });
  }
  return databasePromise;
}

async function getSetting(key) {
  const database = await getDatabase();
  const row = await database.getFirstAsync("SELECT value FROM app_settings WHERE key = ?", key);
  return row ? row.value : null;
}

async function setSetting(key, value) {
  const database = await getDatabase();
  await database.runAsync(
    "INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)",
    key,
    String(value),
  );
}

async function loadRawState() {
  const database = await getDatabase();
  const row = await database.getFirstAsync("SELECT value FROM app_state WHERE key = ?", "state");
  if (!row) return null;
  try {
    return JSON.parse(row.value);
  } catch (error) {
    return null;
  }
}

async function saveRawState(value) {
  const database = await getDatabase();
  await database.runAsync(
    "INSERT OR REPLACE INTO app_state (key, value) VALUES (?, ?)",
    "state",
    JSON.stringify(value),
  );
}

module.exports = {
  getSetting,
  initDb: getDatabase,
  loadRawState,
  saveRawState,
  setSetting,
};
