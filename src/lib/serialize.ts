import { tr } from '../i18n';
import type { BookRecord, MosaicRecord } from '../types';
import { newId } from './db';

export interface MosaicExport {
  app: 'mosaica';
  version: 1;
  exportedAt: number;
  mosaics: SerializedMosaic[];
  /** Saved books (full backups only). Their mosaic ids refer to `mosaics`. */
  books?: BookRecord[];
}

export type SerializedMosaic = Omit<MosaicRecord, 'source'> & { source: string; sourceType: string };

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(url: string): Promise<Blob> {
  const res = await fetch(url);
  return res.blob();
}

export async function exportMosaics(records: MosaicRecord[], books?: BookRecord[]): Promise<MosaicExport> {
  const mosaics: SerializedMosaic[] = [];
  for (const rec of records) {
    const { source, ...rest } = rec;
    mosaics.push({ ...rest, source: await blobToDataUrl(source), sourceType: source.type });
  }
  return { app: 'mosaica', version: 1, exportedAt: Date.now(), mosaics, ...(books?.length ? { books } : {}) };
}

export async function importMosaics(json: unknown): Promise<MosaicRecord[]> {
  return (await importBackup(json)).mosaics;
}

/** Reads an export. Everything gets new ids, so books are pointed at the imported copies of their mosaics. */
export async function importBackup(json: unknown): Promise<{ mosaics: MosaicRecord[]; books: BookRecord[] }> {
  const data = json as Partial<MosaicExport>;
  if (!data || data.app !== 'mosaica' || !Array.isArray(data.mosaics)) {
    throw new Error(tr().errors.notExport);
  }
  const mosaics: MosaicRecord[] = [];
  const idMap = new Map<string, string>();
  for (const m of data.mosaics) {
    if (!m || typeof m !== 'object' || !m.grid || !m.puzzle || !m.settings || typeof m.source !== 'string') continue;
    const { source, sourceType: _type, ...rest } = m;
    const blob = await dataUrlToBlob(source);
    const id = newId();
    if (typeof m.id === 'string') idMap.set(m.id, id);
    mosaics.push({ ...rest, id, source: blob, updatedAt: Date.now() });
  }
  const books: BookRecord[] = [];
  for (const b of Array.isArray(data.books) ? data.books : []) {
    if (!b || typeof b !== 'object' || !Array.isArray(b.mosaicIds)) continue;
    const mosaicIds = b.mosaicIds.map((id) => idMap.get(id)).filter((id): id is string => !!id);
    if (!mosaicIds.length) continue;
    books.push({ ...b, id: newId(), mosaicIds, updatedAt: Date.now() });
  }
  return { mosaics, books };
}

export function downloadJson(obj: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(obj)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
