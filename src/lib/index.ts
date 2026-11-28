// src/lib/index.ts - shared utilities (non-API)
export { safeFetch } from './safeFetch';
export type { FetchResult } from './safeFetch';

export { safeStorage, get as getStorage, set as setStorage, isAvailable as isStorageAvailable } from './safeStorage';

export {
  load as loadReminderSettings,
  save as saveReminderSettings,
  mirrorToServiceWorker,
  readFromServiceWorkerCache,
  parseAndValidate as parseAndValidateReminderSettings,
  isDue as isReminderDue,
  DEFAULT_REMINDER_SETTINGS,
} from './reminderSettings';
export type { ReminderSettings, ReminderCity } from './reminderSettings';
