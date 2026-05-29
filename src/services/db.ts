import type { DataStore } from "@/data/seed";

// Thin IndexedDB wrapper. The whole mock store is persisted under one key so
// the demo survives a page reload. Photos are data URLs, which is why this
// uses IndexedDB rather than localStorage (no practical size cap).

const DB_NAME = "starrez-inspections";
const STORE_NAME = "kv";
const KEY = "data-store";
const VERSION = 1;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE_NAME);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadStore(): Promise<DataStore | null> {
  try {
    const db = await openDB();
    return await new Promise<DataStore | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(KEY);
      req.onsuccess = () => resolve((req.result as DataStore) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null; // private mode / unavailable — fall back to in-memory only
  }
}

export async function saveStore(store: DataStore): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(store, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* ignore persistence failures in the prototype */
  }
}

export async function clearStore(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    /* ignore */
  }
}
