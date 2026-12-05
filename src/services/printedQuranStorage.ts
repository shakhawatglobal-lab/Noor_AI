import {
  PRINTED_QURAN_PROXY_ALLOWLIST,
  getPrintedQuranEditionById,
} from '../data/printedQuranEditions';
import { resolvePublicAsset } from '../utils/assetUrl';
import { resolveApiUrl } from './api';

export const PRINTED_QURAN_CHUNK_SIZE = 2 * 1024 * 1024; // 2 MB slices for mobile RAM safety

const DB_NAME = 'noor-printed-quran-v1';
const DB_VERSION = 1;
const STORE_EDITIONS = 'editions';
const STORE_CHUNKS = 'chunks';

export type PrintedQuranDownloadStatus =
  | 'idle'
  | 'downloading'
  | 'paused'
  | 'completed'
  | 'error';

export interface PrintedQuranRecord {
  editionId: string;
  status: PrintedQuranDownloadStatus;
  downloadedBytes: number;
  totalBytes: number;
  chunkSize: number;
  chunkCount: number;
  lastPage: number;
  totalPages?: number;
  bookmarks: number[];
  lastOpenedAt?: string;
  downloadedAt?: string;
  sourceKind: 'catalog' | 'imported';
  customFileName?: string;
  customCoverDataUrl?: string;
  errorMessage?: string;
  updatedAt: string;
}

interface StoredPdfChunk {
  editionId: string;
  chunkIndex: number;
  data: ArrayBuffer;
}

type RecordsListener = (records: Record<string, PrintedQuranRecord>) => void;

const listeners = new Set<RecordsListener>();
const activeDownloads = new Map<string, AbortController>();
let cachedRecords: Record<string, PrintedQuranRecord> = {};
let hydrationPromise: Promise<Record<string, PrintedQuranRecord>> | null = null;

function openPdfDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('Offline IndexedDB storage is not supported in this browser.'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_EDITIONS)) {
        db.createObjectStore(STORE_EDITIONS, { keyPath: 'editionId' });
      }
      if (!db.objectStoreNames.contains(STORE_CHUNKS)) {
        db.createObjectStore(STORE_CHUNKS, { keyPath: ['editionId', 'chunkIndex'] });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Unable to open offline Quran storage.'));
  });
}

function emitRecords(): void {
  const snapshot = { ...cachedRecords };
  for (const listener of listeners) {
    listener(snapshot);
  }
}

async function putEditionRecord(
  db: IDBDatabase,
  record: PrintedQuranRecord
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_EDITIONS, 'readwrite');
    tx.objectStore(STORE_EDITIONS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save edition metadata.'));
  });
}

async function getEditionRecordFromDb(
  db: IDBDatabase,
  editionId: string
): Promise<PrintedQuranRecord | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_EDITIONS, 'readonly');
    const req = tx.objectStore(STORE_EDITIONS).get(editionId);
    req.onsuccess = () => resolve((req.result as PrintedQuranRecord | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error('Failed to read edition metadata.'));
  });
}

async function putPdfChunk(
  db: IDBDatabase,
  editionId: string,
  chunkIndex: number,
  data: ArrayBuffer
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CHUNKS, 'readwrite');
    tx.objectStore(STORE_CHUNKS).put({
      editionId,
      chunkIndex,
      data,
    } satisfies StoredPdfChunk);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to store PDF chunk offline.'));
  });
}

async function deleteChunksForEdition(
  db: IDBDatabase,
  editionId: string
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_CHUNKS, 'readwrite');
    const range = IDBKeyRange.bound([editionId, 0], [editionId, Number.MAX_SAFE_INTEGER]);
    tx.objectStore(STORE_CHUNKS).delete(range);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to remove stored PDF chunks.'));
  });
}

async function countContiguousChunks(
  db: IDBDatabase,
  editionId: string
): Promise<{ count: number; totalChunkBytes: number }> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CHUNKS, 'readonly');
    const store = tx.objectStore(STORE_CHUNKS);
    const range = IDBKeyRange.bound([editionId, 0], [editionId, Number.MAX_SAFE_INTEGER]);
    const req = store.openCursor(range);
    let expectedIndex = 0;
    let totalChunkBytes = 0;

    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) {
        resolve({ count: expectedIndex, totalChunkBytes });
        return;
      }
      const val = cursor.value as StoredPdfChunk;
      if (val.chunkIndex !== expectedIndex) {
        resolve({ count: expectedIndex, totalChunkBytes });
        return;
      }
      expectedIndex += 1;
      totalChunkBytes += val.data?.byteLength ?? 0;
      cursor.continue();
    };
    req.onerror = () => reject(req.error ?? new Error('Failed to inspect stored PDF chunks.'));
  });
}

function parseContentRangeTotal(header: string | null): number | null {
  if (!header) return null;
  const match = /^bytes\s+\d+-\d+\/(\d+)$/i.exec(header.trim());
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function hasPdfMagicHeader(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 4) return false;
  return (
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 // F
  );
}

function concatUint8Arrays(a: Uint8Array, b: Uint8Array): Uint8Array {
  if (a.byteLength === 0) return b;
  if (b.byteLength === 0) return a;
  const merged = new Uint8Array(a.byteLength + b.byteLength);
  merged.set(a, 0);
  merged.set(b, a.byteLength);
  return merged;
}

function formatStorageError(err: unknown): string {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String((err as { name?: string }).name);
    if (name === 'QuotaExceededError') {
      return 'Device browser storage quota is full. Delete another offline PDF or free device space and resume.';
    }
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return 'Download interrupted. Tap Resume when online to continue from the last saved chunk.';
}

export function isDownloadActive(editionId: string): boolean {
  return activeDownloads.has(editionId);
}

export async function getAllPrintedQuranRecords(): Promise<Record<string, PrintedQuranRecord>> {
  if (hydrationPromise) return hydrationPromise;
  hydrationPromise = (async () => {
    let db: IDBDatabase | null = null;
    try {
      db = await openPdfDb();
      const rows = await new Promise<PrintedQuranRecord[]>((resolve, reject) => {
        const tx = db!.transaction(STORE_EDITIONS, 'readonly');
        const req = tx.objectStore(STORE_EDITIONS).getAll();
        req.onsuccess = () =>
          resolve(Array.isArray(req.result) ? (req.result as PrintedQuranRecord[]) : []);
        req.onerror = () => reject(req.error);
      });

      const map: Record<string, PrintedQuranRecord> = {};
      for (const row of rows) {
        // Recover interrupted downloads cleanly as paused unless actively running
        if (row.status === 'downloading' && !activeDownloads.has(row.editionId)) {
          const recovered: PrintedQuranRecord = {
            ...row,
            status: row.downloadedBytes > 0 ? 'paused' : 'idle',
            errorMessage: undefined,
            updatedAt: new Date().toISOString(),
          };
          await putEditionRecord(db, recovered);
          map[row.editionId] = recovered;
        } else {
          map[row.editionId] = row;
        }
      }
      cachedRecords = map;
      emitRecords();
      return { ...map };
    } catch {
      return { ...cachedRecords };
    } finally {
      db?.close();
      hydrationPromise = null;
    }
  })();

  return hydrationPromise;
}

export function subscribePrintedQuranRecords(listener: RecordsListener): () => void {
  listeners.add(listener);
  listener({ ...cachedRecords });
  void getAllPrintedQuranRecords();
  return () => {
    listeners.delete(listener);
  };
}

function updateCachedRecord(record: PrintedQuranRecord): void {
  cachedRecords = {
    ...cachedRecords,
    [record.editionId]: record,
  };
  emitRecords();
}

export function pauseDownload(editionId: string): void {
  const controller = activeDownloads.get(editionId);
  if (controller) {
    controller.abort();
  }
}

export async function startOrResumeDownload(editionId: string): Promise<void> {
  if (activeDownloads.has(editionId)) {
    return;
  }

  const edition = getPrintedQuranEditionById(editionId);
  const hasVerifiedSource = Boolean(
    edition &&
      edition.availability === 'downloadable' &&
      (edition.localPublicAsset || PRINTED_QURAN_PROXY_ALLOWLIST[editionId])
  );
  if (!edition || !hasVerifiedSource) {
    throw new Error('No verified free downloadable source is available for this edition.');
  }

  const controller = new AbortController();
  activeDownloads.set(editionId, controller);

  let db: IDBDatabase | null = null;
  let nextChunkIndex = 0;
  let writtenBytes = 0;
  let totalBytes = edition.expectedSizeBytes ?? 0;
  let chunkSize = PRINTED_QURAN_CHUNK_SIZE;
  let existingRecord: PrintedQuranRecord | null = null;

  try {
    db = await openPdfDb();
    existingRecord = await getEditionRecordFromDb(db, editionId);

    const contiguous = await countContiguousChunks(db, editionId);
    chunkSize = existingRecord?.chunkSize || PRINTED_QURAN_CHUNK_SIZE;

    if (
      existingRecord?.status === 'completed' &&
      existingRecord.totalBytes > 0 &&
      contiguous.totalChunkBytes >= existingRecord.totalBytes
    ) {
      updateCachedRecord(existingRecord);
      return;
    }

    // Resume only on clean chunk boundaries to avoid fragmented trailing partial chunks
    if (
      contiguous.count > 0 &&
      existingRecord &&
      contiguous.totalChunkBytes >= contiguous.count * chunkSize
    ) {
      nextChunkIndex = contiguous.count;
      writtenBytes = contiguous.count * chunkSize;
      totalBytes = existingRecord.totalBytes || totalBytes;
    } else if (contiguous.count > 0) {
      await deleteChunksForEdition(db, editionId);
      nextChunkIndex = 0;
      writtenBytes = 0;
    }

    const baseRecord: PrintedQuranRecord = {
      editionId,
      status: 'downloading',
      downloadedBytes: writtenBytes,
      totalBytes,
      chunkSize,
      chunkCount: nextChunkIndex,
      lastPage: existingRecord?.lastPage ?? 1,
      totalPages: existingRecord?.totalPages,
      bookmarks: existingRecord?.bookmarks ?? [],
      lastOpenedAt: existingRecord?.lastOpenedAt,
      downloadedAt: existingRecord?.downloadedAt,
      sourceKind: 'catalog',
      errorMessage: undefined,
      updatedAt: new Date().toISOString(),
    };
    await putEditionRecord(db, baseRecord);
    updateCachedRecord(baseRecord);

    const candidateUrls: string[] = [];
    if (edition.localPublicAsset) {
      candidateUrls.push(resolvePublicAsset(edition.localPublicAsset));
    }
    if (PRINTED_QURAN_PROXY_ALLOWLIST[editionId]) {
      candidateUrls.push(resolveApiUrl(`/api/printed-quran/file/${encodeURIComponent(editionId)}`));
    }

    const fetchWithFallback = async (rangeStart: number): Promise<Response> => {
      const headers: Record<string, string> = {};
      if (rangeStart > 0) {
        headers.Range = `bytes=${rangeStart}-`;
      }
      let lastError: Error | null = null;
      for (let i = 0; i < candidateUrls.length; i += 1) {
        const url = candidateUrls[i];
        const hasNextCandidate = i < candidateUrls.length - 1;
        try {
          const response = await fetch(url, {
            method: 'GET',
            headers,
            signal: controller.signal,
          });
          if (response.status === 416 && rangeStart > 0) {
            return response;
          }
          if (!response.ok) {
            if (hasNextCandidate && (response.status === 404 || response.status >= 500)) {
              continue;
            }
            const errJson = (await response.json().catch(() => ({}))) as { error?: string };
            throw new Error(
              errJson.error || `Unable to download PDF (${response.status} ${response.statusText}).`
            );
          }
          const ct = (response.headers.get('content-type') || '').toLowerCase();
          if (ct.includes('text/html') || ct.includes('application/json')) {
            if (hasNextCandidate) {
              continue;
            }
            throw new Error('Server returned a non-PDF response for this edition.');
          }
          return response;
        } catch (err) {
          if (
            (err instanceof DOMException && err.name === 'AbortError') ||
            controller.signal.aborted
          ) {
            throw err;
          }
          lastError = err instanceof Error ? err : new Error('Unable to reach PDF source.');
          if (!hasNextCandidate) {
            throw lastError;
          }
        }
      }
      throw lastError ?? new Error('Unable to download PDF.');
    };

    const res = await fetchWithFallback(writtenBytes);

    if (res.status === 416 && writtenBytes > 0) {
      if (totalBytes > 0 && contiguous.totalChunkBytes < totalBytes) {
        await deleteChunksForEdition(db, editionId);
        nextChunkIndex = 0;
        writtenBytes = 0;
        throw new Error(
          'Saved partial PDF chunks did not match expected file size. Tap Resume to restart cleanly.'
        );
      }
      const finalRec: PrintedQuranRecord = {
        ...baseRecord,
        status: 'completed',
        downloadedBytes: contiguous.totalChunkBytes,
        totalBytes: contiguous.totalChunkBytes,
        chunkCount: contiguous.count,
        downloadedAt: new Date().toISOString(),
        errorMessage: undefined,
        updatedAt: new Date().toISOString(),
      };
      await putEditionRecord(db, finalRec);
      updateCachedRecord(finalRec);
      return;
    }

    if (writtenBytes > 0 && res.status === 200) {
      // Upstream ignored Range header; restart cleanly from byte 0
      await deleteChunksForEdition(db, editionId);
      nextChunkIndex = 0;
      writtenBytes = 0;
    }

    const contentRangeTotal = parseContentRangeTotal(res.headers.get('content-range'));
    const contentLengthHeader = Number(res.headers.get('content-length') || 0);
    if (contentRangeTotal) {
      totalBytes = contentRangeTotal;
    } else if (res.status === 200 && contentLengthHeader > 0) {
      totalBytes = contentLengthHeader;
    } else if (res.status === 206 && contentLengthHeader > 0 && !totalBytes) {
      totalBytes = writtenBytes + contentLengthHeader;
    }

    if (!res.body) {
      throw new Error('Streaming download is unsupported in this browser environment.');
    }

    const reader = res.body.getReader();
    let pending: Uint8Array = new Uint8Array(0);
    let lastUiEmitMs = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        pending = concatUint8Arrays(pending, value);
      }

      while (pending.byteLength >= chunkSize) {
        const slice = pending.slice(0, chunkSize);
        if (nextChunkIndex === 0 && !hasPdfMagicHeader(slice)) {
          throw new Error('Downloaded file header is not a valid PDF document.');
        }

        const copy = new Uint8Array(slice);
        await putPdfChunk(db, editionId, nextChunkIndex, copy.buffer);

        nextChunkIndex += 1;
        writtenBytes += slice.byteLength;
        pending = pending.slice(chunkSize);

        const chunkCheckpoint: PrintedQuranRecord = {
          ...baseRecord,
          status: 'downloading',
          downloadedBytes: writtenBytes,
          totalBytes: Math.max(totalBytes, writtenBytes),
          chunkCount: nextChunkIndex,
          updatedAt: new Date().toISOString(),
        };
        await putEditionRecord(db, chunkCheckpoint);
        updateCachedRecord(chunkCheckpoint);
        lastUiEmitMs = Date.now();
      }

      const now = Date.now();
      if (pending.byteLength > 0 && now - lastUiEmitMs >= 160) {
        lastUiEmitMs = now;
        updateCachedRecord({
          ...baseRecord,
          status: 'downloading',
          downloadedBytes: writtenBytes + pending.byteLength,
          totalBytes: Math.max(totalBytes, writtenBytes + pending.byteLength),
          chunkCount: nextChunkIndex,
          updatedAt: new Date().toISOString(),
        });
      }
    }

    const finalExpectedBytes = totalBytes > 0 ? totalBytes : 0;
    const totalAvailableIfFlushed = writtenBytes + pending.byteLength;
    if (finalExpectedBytes > 0 && totalAvailableIfFlushed < finalExpectedBytes) {
      throw new Error(
        `Download interrupted (${formatBytes(writtenBytes)} of ${formatBytes(finalExpectedBytes)} saved). Tap Resume to continue.`
      );
    }

    if (pending.byteLength > 0) {
      if (nextChunkIndex === 0 && !hasPdfMagicHeader(pending)) {
        throw new Error('Downloaded file header is not a valid PDF document.');
      }
      const finalCopy = new Uint8Array(pending);
      await putPdfChunk(db, editionId, nextChunkIndex, finalCopy.buffer);
      nextChunkIndex += 1;
      writtenBytes += pending.byteLength;
    }

    if (writtenBytes <= 0) {
      throw new Error('Downloaded PDF file was empty.');
    }

    const completedRecord: PrintedQuranRecord = {
      ...baseRecord,
      status: 'completed',
      downloadedBytes: writtenBytes,
      totalBytes: writtenBytes,
      chunkCount: nextChunkIndex,
      downloadedAt: new Date().toISOString(),
      errorMessage: undefined,
      updatedAt: new Date().toISOString(),
    };
    await putEditionRecord(db, completedRecord);
    updateCachedRecord(completedRecord);
  } catch (err) {
    const isAbort =
      (err instanceof DOMException && err.name === 'AbortError') ||
      controller.signal.aborted;

    if (db) {
      const pausedOrErr: PrintedQuranRecord = {
        editionId,
        status: isAbort ? 'paused' : 'error',
        downloadedBytes: writtenBytes,
        totalBytes,
        chunkSize,
        chunkCount: nextChunkIndex,
        lastPage: existingRecord?.lastPage ?? 1,
        totalPages: existingRecord?.totalPages,
        bookmarks: existingRecord?.bookmarks ?? [],
        lastOpenedAt: existingRecord?.lastOpenedAt,
        downloadedAt: existingRecord?.downloadedAt,
        sourceKind: 'catalog',
        errorMessage: isAbort ? undefined : formatStorageError(err),
        updatedAt: new Date().toISOString(),
      };
      try {
        await putEditionRecord(db, pausedOrErr);
      } catch {
        // ignore persistence error after abort
      }
      updateCachedRecord(pausedOrErr);
    }
    if (!isAbort) {
      throw err;
    }
  } finally {
    activeDownloads.delete(editionId);
    db?.close();
  }
}

export async function importLocalPdfFile(
  editionId: string,
  file: File
): Promise<PrintedQuranRecord> {
  if (activeDownloads.has(editionId)) {
    throw new Error('Pause or cancel the active download before importing a local file.');
  }
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.pdf') && file.type !== 'application/pdf') {
    throw new Error('Please choose a valid .pdf Quran file.');
  }
  if (file.size < 1024) {
    throw new Error('Selected PDF file is too small or empty.');
  }

  const headSlice = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (!hasPdfMagicHeader(headSlice)) {
    throw new Error('The selected file does not contain a valid PDF header (%PDF).');
  }

  const db = await openPdfDb();
  try {
    const existing = await getEditionRecordFromDb(db, editionId);
    await deleteChunksForEdition(db, editionId);

    const chunkSize = PRINTED_QURAN_CHUNK_SIZE;
    let offset = 0;
    let chunkIndex = 0;

    while (offset < file.size) {
      const end = Math.min(file.size, offset + chunkSize);
      const buffer = await file.slice(offset, end).arrayBuffer();
      await putPdfChunk(db, editionId, chunkIndex, buffer);
      offset = end;
      chunkIndex += 1;

      updateCachedRecord({
        editionId,
        status: 'downloading',
        downloadedBytes: offset,
        totalBytes: file.size,
        chunkSize,
        chunkCount: chunkIndex,
        lastPage: existing?.lastPage ?? 1,
        bookmarks: existing?.bookmarks ?? [],
        sourceKind: 'imported',
        customFileName: file.name,
        updatedAt: new Date().toISOString(),
      });
    }

    const record: PrintedQuranRecord = {
      editionId,
      status: 'completed',
      downloadedBytes: file.size,
      totalBytes: file.size,
      chunkSize,
      chunkCount: chunkIndex,
      lastPage: 1,
      bookmarks: [],
      downloadedAt: new Date().toISOString(),
      sourceKind: 'imported',
      customFileName: file.name,
      customCoverDataUrl: undefined,
      errorMessage: undefined,
      updatedAt: new Date().toISOString(),
    };
    await putEditionRecord(db, record);
    updateCachedRecord(record);
    return record;
  } finally {
    db.close();
  }
}

export async function deleteEditionDownload(editionId: string): Promise<void> {
  const controller = activeDownloads.get(editionId);
  if (controller) {
    controller.abort();
    activeDownloads.delete(editionId);
  }
  const db = await openPdfDb();
  try {
    await deleteChunksForEdition(db, editionId);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_EDITIONS, 'readwrite');
      tx.objectStore(STORE_EDITIONS).delete(editionId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    const next = { ...cachedRecords };
    delete next[editionId];
    cachedRecords = next;
    emitRecords();
  } finally {
    db.close();
  }
}

export async function clearAllPrintedQuranDownloads(): Promise<void> {
  for (const controller of activeDownloads.values()) {
    controller.abort();
  }
  activeDownloads.clear();

  const db = await openPdfDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_EDITIONS, STORE_CHUNKS], 'readwrite');
      tx.objectStore(STORE_CHUNKS).clear();
      tx.objectStore(STORE_EDITIONS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    cachedRecords = {};
    emitRecords();
  } finally {
    db.close();
  }
}

export async function saveReaderProgress(
  editionId: string,
  lastPage: number,
  totalPages?: number,
  customCoverDataUrl?: string
): Promise<void> {
  const db = await openPdfDb();
  try {
    const existing = await getEditionRecordFromDb(db, editionId);
    if (!existing) return;
    const next: PrintedQuranRecord = {
      ...existing,
      lastPage: Math.max(1, lastPage),
      totalPages: totalPages ?? existing.totalPages,
      customCoverDataUrl: customCoverDataUrl ?? existing.customCoverDataUrl,
      lastOpenedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await putEditionRecord(db, next);
    updateCachedRecord(next);
  } finally {
    db.close();
  }
}

export async function togglePdfBookmark(editionId: string, page: number): Promise<number[]> {
  const db = await openPdfDb();
  try {
    const existing = await getEditionRecordFromDb(db, editionId);
    if (!existing) return [];
    const set = new Set(existing.bookmarks ?? []);
    if (set.has(page)) {
      set.delete(page);
    } else {
      set.add(page);
    }
    const sorted = Array.from(set).sort((a, b) => a - b);
    const next: PrintedQuranRecord = {
      ...existing,
      bookmarks: sorted,
      updatedAt: new Date().toISOString(),
    };
    await putEditionRecord(db, next);
    updateCachedRecord(next);
    return sorted;
  } finally {
    db.close();
  }
}

export async function readPdfByteRange(
  editionId: string,
  chunkSize: number,
  totalBytes: number,
  begin: number,
  end: number
): Promise<Uint8Array> {
  const safeBegin = Math.max(0, begin);
  const safeEnd = Math.min(totalBytes, end);
  const length = Math.max(0, safeEnd - safeBegin);
  if (length === 0) return new Uint8Array(0);

  const startChunk = Math.floor(safeBegin / chunkSize);
  const endChunk = Math.floor((safeEnd - 1) / chunkSize);

  const db = await openPdfDb();
  try {
    const chunks = await new Promise<StoredPdfChunk[]>((resolve, reject) => {
      const tx = db.transaction(STORE_CHUNKS, 'readonly');
      const range = IDBKeyRange.bound([editionId, startChunk], [editionId, endChunk]);
      const req = tx.objectStore(STORE_CHUNKS).getAll(range);
      req.onsuccess = () =>
        resolve(Array.isArray(req.result) ? (req.result as StoredPdfChunk[]) : []);
      req.onerror = () => reject(req.error ?? new Error('Failed to read offline PDF slice.'));
    });

    const out = new Uint8Array(length);
    for (const chunk of chunks) {
      const chunkGlobalStart = chunk.chunkIndex * chunkSize;
      const chunkBytes = new Uint8Array(chunk.data);
      const chunkGlobalEnd = chunkGlobalStart + chunkBytes.byteLength;

      const copyStart = Math.max(safeBegin, chunkGlobalStart);
      const copyEnd = Math.min(safeEnd, chunkGlobalEnd);
      if (copyEnd <= copyStart) continue;

      const srcOffset = copyStart - chunkGlobalStart;
      const dstOffset = copyStart - safeBegin;
      out.set(chunkBytes.subarray(srcOffset, srcOffset + (copyEnd - copyStart)), dstOffset);
    }

    return out;
  } finally {
    db.close();
  }
}

export async function getDeviceStorageEstimate(): Promise<{
  usedBytes: number;
  quotaBytes: number;
  supported: boolean;
}> {
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return {
        usedBytes: est.usage ?? 0,
        quotaBytes: est.quota ?? 0,
        supported: true,
      };
    } catch {
      // fall through
    }
  }
  return { usedBytes: 0, quotaBytes: 0, supported: false };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}
