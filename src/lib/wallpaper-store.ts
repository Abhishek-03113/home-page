/** Wallpaper images live in IndexedDB: localStorage is too small for them. */
const DB_NAME = "ap3x";
const STORE = "wallpapers";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export function getWallpaper(id: string): Promise<Blob | undefined> {
  return run<Blob | undefined>("readonly", (store) => store.get(id));
}

/** Keep only the new image, so replaced wallpapers do not pile up. */
export async function saveWallpaper(id: string, blob: Blob): Promise<void> {
  await run("readwrite", (store) => {
    store.clear();
    return store.put(blob, id);
  });
}

export async function clearWallpapers(): Promise<void> {
  await run("readwrite", (store) => store.clear());
}
