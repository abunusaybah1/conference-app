// How long recordings are kept before they are deleted.
export const RETENTION_DAYS = 5;
export const RETENTION_HOURS = RETENTION_DAYS * 24;

// Each account can keep this many recordings at once (protects free storage)
export const MAX_STORED_RECORDINGS = 20;

// One account can start this many classes in 24 hours
export const MAX_CLASSES_PER_DAY = 20;