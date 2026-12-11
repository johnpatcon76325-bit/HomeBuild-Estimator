import { defaultPriceBook, type PriceBookState } from "./supplier-pricing";
import type { Job } from "./types";

const KEY = "joblock.electro.v1";
const PRICE_KEY = "joblock.electro.prices.v1";
const DB_NAME = "joblock-electro";
const STORE = "blueprints";

export interface StoreData {
  activeId: string;
  jobs: Job[];
}

export function loadStore(): StoreData | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as StoreData;
    if (!data || !Array.isArray(data.jobs) || data.jobs.length === 0) return null;
    return data;
  } catch {
    return null;
  }
}

export function saveStore(data: StoreData): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function loadPriceBook(): PriceBookState {
  if (typeof localStorage === "undefined") return defaultPriceBook();
  try {
    const raw = localStorage.getItem(PRICE_KEY);
    if (!raw) return defaultPriceBook();
    const data = JSON.parse(raw) as Partial<PriceBookState>;
    const book = data.book === "nc-avg" || data.book === "custom" || data.book === "ces" ? data.book : "ces";
    const overrides: Record<string, number> = {};
    if (data.overrides && typeof data.overrides === "object") {
      for (const [sku, price] of Object.entries(data.overrides)) {
        const value = Number(price);
        if (Number.isFinite(value) && value >= 0) overrides[sku] = value;
      }
    }
    return { book, overrides };
  } catch {
    return defaultPriceBook();
  }
}

export function savePriceBook(state: PriceBookState): boolean {
  try {
    localStorage.setItem(PRICE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) {
        request.result.createObjectStore(STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveBlueprint(jobId: string, blob: Blob): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(blob, jobId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadBlueprint(jobId: string): Promise<Blob | null> {
  const db = await openDb();
  const blob = await new Promise<Blob | null>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).get(jobId);
    request.onsuccess = () => resolve((request.result as Blob | undefined) ?? null);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return blob;
}
