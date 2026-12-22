/**
 * lib/photoStore.ts
 *
 * The user's photographs of a property, kept in this browser (IndexedDB):
 * one cover, a small captioned gallery, and a before and after of a room.
 * Each is resized before it is stored and is never uploaded.
 * Browser only: call from effects and event handlers.
 *
 * All of them share the one original store under keys made from the
 * property's id, so the database never needs an upgrade.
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

export type RoomPhotoSide = "before" | "after";

/** The key a room photo is kept under. Use it as the id for readPhoto, writePhoto and deletePhoto, and never for the sample property. */
export const roomPhotoKey = (propertyId: string, side: RoomPhotoSide): string => `${propertyId}:room-${side}`;
const galleryKey = (propertyId: string): string => `${propertyId}:gallery`;

export const MAX_GALLERY_PHOTOS = 8;

export interface GalleryPhoto {
  id: string;
  blob: Blob;
  caption: string;
}

function parseGalleryPhoto(raw: unknown): GalleryPhoto | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { id, blob, caption } = raw as Record<string, unknown>;
  if (typeof id !== "string" || id === "" || !(blob instanceof Blob)) return null;
  return { id, blob, caption: typeof caption === "string" ? caption : "" };
}

/** The stored gallery. Damaged and repeated entries are dropped; a photo without a readable caption keeps its place. */
export function parseGallery(raw: unknown): GalleryPhoto[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(parseGalleryPhoto)
    .filter((photo): photo is GalleryPhoto => photo !== null)
    .filter((photo, index, all) => all.findIndex((other) => other.id === photo.id) === index)
    .slice(0, MAX_GALLERY_PHOTOS);
}

/** Empty when there are none or the browser blocks the store. Never rejects. */
export async function readGallery(propertyId: string): Promise<GalleryPhoto[]> {
  try {
    return parseGallery(await withStore<unknown>("readonly", (store) => store.get(galleryKey(propertyId))));
  } catch {
    return [];
  }
}

/** Replaces the gallery. Resolves with false when the browser refused; never rejects, so check the answer. */
export async function writeGallery(propertyId: string, photos: readonly GalleryPhoto[]): Promise<boolean> {
  try {
    await withStore("readwrite", (store) => store.put(photos.slice(0, MAX_GALLERY_PHOTOS), galleryKey(propertyId)));
    return true;
  } catch {
    return false;
  }
}

/** Removes the cover and every photo kept under a key that starts with the home's id (gallery, rooms, projects) together, or none of them. False when the browser refused; never rejects. */
export async function deletePropertyPhotos(propertyId: string): Promise<boolean> {
  try {
    await withStore("readwrite", (store) => {
      store.delete(IDBKeyRange.bound(`${propertyId}:`, `${propertyId}:\uffff`));
      return store.delete(propertyId);
    });
    return true;
  } catch {
    return false;
  }
}
