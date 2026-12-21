/**
 * lib/photoStore.ts
 *
 * One photograph per property, chosen by the user and kept in this browser
 * (IndexedDB). It is resized before it is stored and is never uploaded.
 * Browser only: call from effects and event handlers.
 */

const DB_NAME = "evalative-photos";
const STORE = "cover";
export const MAX_PHOTO_FILE_BYTES = 20 * 1024 * 1024;
const MAX_EDGE_PX = 1400;
const JPEG_QUALITY = 0.82;

/** Why a file cannot be used, in words for the user; null when it can. */
export function photoFileProblem(file: Pick<File, "type" | "size">): string | null {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return "Choose a JPEG, PNG or WebP photo.";
  return file.size > MAX_PHOTO_FILE_BYTES ? "Choose a photo under 20 MB." : null;
}

/** The size that fits inside MAX_EDGE_PX without enlarging. */
export function fittedSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, MAX_EDGE_PX / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** Redrawn as a JPEG, which also drops the location and camera details phones write into a photo. */
export async function resizePhoto(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const size = fittedSize(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot resize photos.");
    context.drawImage(bitmap, 0, 0, size.width, size.height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The photo could not be read."))), "image/jpeg", JPEG_QUALITY));
  } finally {
    bitmap.close();
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = run(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export async function readPhoto(propertyId: string): Promise<Blob | null> {
  const stored: unknown = await withStore("readonly", (store) => store.get(propertyId));
  return stored instanceof Blob ? stored : null;
}
export async function writePhoto(propertyId: string, photo: Blob): Promise<void> {
  await withStore("readwrite", (store) => store.put(photo, propertyId));
}
export async function deletePhoto(propertyId: string): Promise<void> {
  await withStore("readwrite", (store) => store.delete(propertyId));
}
