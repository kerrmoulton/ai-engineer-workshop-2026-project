import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

const sqlite = new Database("data.db");
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

const productionDb = drizzle(sqlite, { schema });

// Mutable ref that tests can reassign. Both production and test use this same object.
export const dbRef: { current: typeof productionDb } = { current: productionDb };
export const db = productionDb;

// getDb is exported so services can call it instead of using dbRef directly.
// In tests, globalThis.__TEST_DB__ is set before the service module loads,
// causing getDb() to return the test DB. In production, the global is not set
// so this falls back to dbRef.current (the production DB).
export function getDb() {
  return (globalThis as any).__TEST_DB__ ?? dbRef.current;
}
