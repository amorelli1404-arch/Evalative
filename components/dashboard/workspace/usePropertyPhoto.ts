"use client";

/**
 * components/dashboard/workspace/usePropertyPhoto.ts
 *
 * The user's own photograph of one property, from this browser
 * (lib/photoStore.ts), as an object URL that is released when it is no
 * longer shown. Every place showing the same property hears about a change.
 */

import { useCallback, useEffect, useState } from "react";
import { deletePhoto, photoFileProblem, readPhoto, resizePhoto, writePhoto } from "../../../lib/photoStore";

const PHOTO_CHANGED_EVENT = "evalative:property-photo-changed";

export interface PropertyPhoto {
  url: string | null;
  /** Keeps a photo. Resolves with why it could not be kept, or null. */
  save: (file: File) => Promise<string | null>;
  remove: () => Promise<string | null>;
}

/** `isRead` says whether this browser has answered yet; until then a null url says nothing. */
export function usePropertyPhoto(propertyId: string | null): PropertyPhoto & { isRead: boolean } {
  const [shown, setShown] = useState<{ propertyId: string; url: string | null } | null>(null);

  useEffect(() => {
    if (propertyId === null) return undefined;
    let isCurrent = true;
    let url: string | null = null;
    const load = async () => {
      // Private windows can refuse the store: the card then simply has no photo.
      const photo = await readPhoto(propertyId).catch(() => null);
      if (!isCurrent) return;
      if (url) URL.revokeObjectURL(url);
      url = photo ? URL.createObjectURL(photo) : null;
      setShown({ propertyId, url });
    };
    const onChange = (event: Event) => {
      if ((event as CustomEvent<string>).detail === propertyId) void load();
    };
    void load();
    window.addEventListener(PHOTO_CHANGED_EVENT, onChange);
    return () => {
      isCurrent = false;
      window.removeEventListener(PHOTO_CHANGED_EVENT, onChange);
      if (url) URL.revokeObjectURL(url);
    };
  }, [propertyId]);

  const save = useCallback(async (file: File) => {
    if (propertyId === null) return "Open one of your own properties first.";
    const problem = photoFileProblem(file);
    if (problem) return problem;
    try {
      await writePhoto(propertyId, await resizePhoto(file));
    } catch {
      return "The photo could not be kept. The file may be damaged, or this browser may be blocking storage.";
    }
    window.dispatchEvent(new CustomEvent(PHOTO_CHANGED_EVENT, { detail: propertyId }));
    return null;
  }, [propertyId]);

  const remove = useCallback(async () => {
    if (propertyId === null) return null;
    try {
      await deletePhoto(propertyId);
    } catch {
      return "The photo could not be removed. Try again.";
    }
    window.dispatchEvent(new CustomEvent(PHOTO_CHANGED_EVENT, { detail: propertyId }));
    return null;
  }, [propertyId]);

  // A photo belongs to the property it was read for, never to the one opened since.
  const isRead = propertyId === null || shown?.propertyId === propertyId;
  return { url: shown !== null && shown.propertyId === propertyId ? shown.url : null, isRead, save, remove };
}
