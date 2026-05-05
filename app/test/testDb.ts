// Test database helper — allows tests to inject a database instance
// without needing vi.mock complexity with ESM.
//
// Usage:
//   import { setTestDb } from "~/test/testDb";
//   vi.mock("~/db", () => ({ dbRef: { current: createTestDb() } }));
//
// The service (gamificationService.ts) reads from a global so that
// even if its module was required before setTestDb was called,
// subsequent getDb() calls pick up the current testDb.
declare global {
  // eslint-disable-next-line novar
  var __TEST_DB__: any;
}

export function setTestDb(db: any) {
  globalThis.__TEST_DB__ = db;
}

export function getTestDb() {
  return globalThis.__TEST_DB__ ?? null;
}
