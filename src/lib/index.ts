// src/lib/index.ts — shared utilities (non-API)
export { safeFetch } from './safeFetch';
export type { FetchResult } from './safeFetch';

export { safeStorage, get as getStorage, set as setStorage, isAvailable as isStorageAvailable } from './safeStorage';
