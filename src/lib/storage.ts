const PREFIX = "ap3x:";

function read(key: string): unknown {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

export function readJSON<T>(key: string, fallback: T): T {
  const stored = read(key);
  return stored && typeof stored === "object" ? ({ ...fallback, ...stored } as T) : fallback;
}

export function readList<T>(key: string, fallback: T[]): T[] {
  const stored = read(key);
  return Array.isArray(stored) ? (stored as T[]) : fallback;
}

/** Best effort: preferences keep working in memory when storage is unavailable. */
export function writeJSON(key: string, value: unknown) {
  try {
    writeList(key, value);
  } catch {
    /* storage unavailable or full */
  }
}

/** Throws when the browser refuses the write, so callers can tell the user. */
export function writeList(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
}
