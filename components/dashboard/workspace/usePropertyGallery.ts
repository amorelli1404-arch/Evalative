"use client";

/**
 * components/dashboard/workspace/usePropertyGallery.ts
 *
 * The user's captioned photos of one home, from this browser
 * (lib/photoStore.ts), as object URLs that are released when a photo is
 * removed, another home is opened or the view closes. Changes run one after
 * another, each on what is stored at that moment, so none is lost.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_GALLERY_PHOTOS, photoFileProblem, readGallery, resizePhoto, writeGallery, type GalleryPhoto } from "../../../lib/photoStore";

export interface ShownGalleryPhoto {
  id: string;
  url: string;
  caption: string;
}

export interface PropertyGallery {
  photos: ShownGalleryPhoto[];
  /** False while the photos are being read, and for the sample property. */
  isReady: boolean;
  /** Keeps as many of the files as fit. `problem` says what was left out and why, or is null. */
  add: (files: File[]) => Promise<{ added: number; problem: string | null }>;
  /** Resolves with why the caption could not be kept, or null. */
  setCaption: (id: string, caption: string) => Promise<string | null>;
  remove: (id: string) => Promise<string | null>;
}

/** One home's photos while they are on screen. */
interface Session {
  propertyId: string;
  isOpen: boolean;
  photos: GalleryPhoto[];
  urls: Map<string, string>;
  queue: Promise<unknown>;
}

const REFUSED = "This browser did not allow the change to be kept. It may be blocking storage or be out of space.";
const NO_PHOTOS: ShownGalleryPhoto[] = [];

/** Matches the object URLs to the photos: new ones are made, and those of removed photos released. */
function syncUrls(session: Session, photos: GalleryPhoto[]): ShownGalleryPhoto[] {
  Array.from(session.urls.keys())
    .filter((id) => !photos.some((photo) => photo.id === id))
    .forEach((id) => {
      URL.revokeObjectURL(session.urls.get(id) as string);
      session.urls.delete(id);
    });
  return photos.map(({ id, blob, caption }) => {
    const url = session.urls.get(id) ?? URL.createObjectURL(blob);
    session.urls.set(id, url);
    return { id, url, caption };
  });
}

async function resizeAll(files: File[]): Promise<{ photos: GalleryPhoto[]; problems: string[] }> {
  const photos: GalleryPhoto[] = [];
  const problems: string[] = [];
  // One at a time: a decoded phone photo takes a lot of memory.
  for (const file of files) {
    const problem = photoFileProblem(file);
    if (problem) {
      problems.push(`${file.name}: ${problem}`);
      continue;
    }
    try {
      photos.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, blob: await resizePhoto(file), caption: "" });
    } catch {
      problems.push(`${file.name}: This photo could not be read. The file may be damaged.`);
    }
  }
  return { photos, problems };
}

export function usePropertyGallery(propertyId: string | null): PropertyGallery {
  const [shown, setShown] = useState<{ propertyId: string; photos: ShownGalleryPhoto[] } | null>(null);
  const sessionRef = useRef<Session | null>(null);

  const show = useCallback((session: Session, photos: GalleryPhoto[]) => {
    session.photos = photos;
    if (session.isOpen) setShown({ propertyId: session.propertyId, photos: syncUrls(session, photos) });
  }, []);

  useEffect(() => {
    if (propertyId === null) return undefined;
    const session: Session = { propertyId, isOpen: true, photos: [], urls: new Map(), queue: Promise.resolve() };
    session.queue = readGallery(propertyId).then((photos) => show(session, photos));
    sessionRef.current = session;
    return () => {
      session.isOpen = false;
      session.urls.forEach((url) => URL.revokeObjectURL(url));
      session.urls.clear();
      if (sessionRef.current === session) sessionRef.current = null;
    };
  }, [propertyId, show]);

  /** True once the change is stored. Nothing changes on screen when the browser refuses. */
  const change = useCallback((session: Session, update: (photos: GalleryPhoto[]) => GalleryPhoto[]): Promise<boolean> => {
    const task = session.queue.then(async () => {
      const stored = await readGallery(session.propertyId);
      // A failed read also gives an empty list, which must not wipe the photos on screen.
      const next = update(stored.length > 0 ? stored : session.photos);
      const isStored = await writeGallery(session.propertyId, next);
      if (isStored) show(session, next);
      return isStored;
    });
    session.queue = task;
    return task;
  }, [show]);

  const add = useCallback(async (files: File[]) => {
    const session = sessionRef.current;
    if (session === null) return { added: 0, problem: "Open one of your own properties first." };
    const room = Math.max(0, MAX_GALLERY_PHOTOS - session.photos.length);
    const { photos, problems } = await resizeAll(files.slice(0, room));
    let added = 0;
    const isStored = photos.length === 0 || (await change(session, (current) => {
      const fitting = photos.slice(0, Math.max(0, MAX_GALLERY_PHOTOS - current.length));
      added = fitting.length;
      return [...current, ...fitting];
    }));
    if (!isStored) return { added: 0, problem: REFUSED };
    const isOverLimit = files.length > room || added < photos.length;
    const all = isOverLimit ? [...problems, `Up to ${MAX_GALLERY_PHOTOS} photos can be kept, so the rest were left out.`] : problems;
    return { added, problem: all.length > 0 ? all.join(" ") : null };
  }, [change]);

  const setCaption = useCallback(async (id: string, caption: string) => {
    const session = sessionRef.current;
    if (session === null) return null;
    return (await change(session, (current) => current.map((photo) => (photo.id === id ? { ...photo, caption } : photo)))) ? null : REFUSED;
  }, [change]);

  const remove = useCallback(async (id: string) => {
    const session = sessionRef.current;
    if (session === null) return null;
    return (await change(session, (current) => current.filter((photo) => photo.id !== id))) ? null : REFUSED;
  }, [change]);

  // Photos belong to the home they were read for, never to the one opened since.
  const isReady = shown !== null && shown.propertyId === propertyId;
  return { photos: isReady ? shown.photos : NO_PHOTOS, isReady, add, setCaption, remove };
}
