/**
 * safeStorage — a tiny wrapper around window.localStorage.
 *
 * Merely accessing window.localStorage can throw (blocked cookies, some private modes),
 * and setItem can throw (quota).
 * All access, getItem and setItem calls are wrapped in try/catch to never crash the app.
 */

function getStorage(): Storage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

export function isAvailable(): boolean {
  try {
    const storage = getStorage();
    if (!storage) return false;
    const testKey = "__wb_test_storage__";
    storage.setItem(testKey, "1");
    storage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function get(key: string): string | null {
  try {
    const storage = getStorage();
    return storage ? storage.getItem(key) : null;
  } catch {
    return null;
  }
}

export function set(key: string, value: string): boolean {
  try {
    const storage = getStorage();
    if (!storage) return false;
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export const safeStorage = {
  get,
  set,
  isAvailable,
};
