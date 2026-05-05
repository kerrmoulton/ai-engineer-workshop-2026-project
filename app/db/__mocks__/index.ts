// Manual mock for ~/db
// Tests call setTestDb() which sets _testDb; we re-read it on every access
// so the service picks up the current value even if getDb() was first called
// when _testDb was null.
const testDbGetter = () => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("~/test/testDb").getTestDb() ?? null;
  } catch {
    return null;
  }
};

export const dbRef = {
  get current() {
    return testDbGetter();
  },
};
export const db = testDbGetter();
