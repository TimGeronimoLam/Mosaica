import { tr } from '../i18n';
import type { BookRecord, MosaicRecord } from '../types';

const DB_NAME = 'mosaica';
const STORE = 'mosaics';
const BOOKS = 'books';
const VERSION = 2;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt');
      }
      if (!db.objectStoreNames.contains(BOOKS)) {
        db.createObjectStore(BOOKS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      // Let a newer version of the app (in another tab) upgrade the database instead of waiting on us.
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    // Another tab still runs an older version of the app and holds the database open.
    req.onblocked = () => {
      dbPromise = null;
      reject(new Error(tr().errors.dbBlocked));
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error(tr().errors.dbOpen));
    };
  });
  return dbPromise;
}

function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error(tr().errors.dbRequest));
  });
}

export async function listMosaics(): Promise<MosaicRecord[]> {
  const db = await openDb();
  const tx = db.transaction(STORE, 'readonly');
  const all = await request(tx.objectStore(STORE).getAll() as IDBRequest<MosaicRecord[]>);
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getMosaic(id: string): Promise<MosaicRecord | undefined> {
  const db = await openDb();
  const tx = db.transaction(STORE, 'readonly');
  return request(tx.objectStore(STORE).get(id) as IDBRequest<MosaicRecord | undefined>);
}

export async function putMosaic(rec: MosaicRecord): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, 'readwrite');
  await request(tx.objectStore(STORE).put(rec));
}

export async function deleteMosaic(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, 'readwrite');
  await request(tx.objectStore(STORE).delete(id));
}

export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Stores a copy of a mosaic under a new id and returns the copy. */
export async function duplicateMosaic(rec: MosaicRecord, title: string): Promise<MosaicRecord> {
  const now = Date.now();
  const copy: MosaicRecord = { ...rec, id: newId(), title, createdAt: now, updatedAt: now };
  await putMosaic(copy);
  return copy;
}

export async function listBooks(): Promise<BookRecord[]> {
  const db = await openDb();
  const tx = db.transaction(BOOKS, 'readonly');
  const all = await request(tx.objectStore(BOOKS).getAll() as IDBRequest<BookRecord[]>);
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getBook(id: string): Promise<BookRecord | undefined> {
  const db = await openDb();
  const tx = db.transaction(BOOKS, 'readonly');
  return request(tx.objectStore(BOOKS).get(id) as IDBRequest<BookRecord | undefined>);
}

export async function putBook(book: BookRecord): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(BOOKS, 'readwrite');
  await request(tx.objectStore(BOOKS).put(book));
}

export async function deleteBook(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(BOOKS, 'readwrite');
  await request(tx.objectStore(BOOKS).delete(id));
}
