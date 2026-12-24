/**
 * components/marketing/quick-tour/browserStore.ts
 *
 * This browser's storage, or null where it is blocked or full. Merely naming
 * localStorage throws in some browsers with cookies turned off, and others
 * hand it out but keep nothing.
 */

const PROBE = "evalative.probe";

export function workingStore(): Storage | null {
  try {
    const store = window.localStorage;
    store.setItem(PROBE, "1");
    store.removeItem(PROBE);
    return store;
  } catch {
    return null;
  }
}
