"use client";

/**
 * components/dashboard/workspace/ProfileProvider.tsx
 *
 * The signed-in person's profile (lib/profile.ts) for every part of the
 * workspace. The record belongs to the account that is signed in: it is read
 * once Clerk says who that is, and read again when that changes, so one
 * person never sees another's name or photo. Signed out it is "guest".
 */

import { useUser } from "@clerk/nextjs";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { withMemoryFallback } from "../../../lib/ownDraft";
import { profileKey, profilePhotoId } from "../../../lib/personalSlots";
import { photoFileProblem, deletePhoto, readPhoto, resizePhoto, writePhoto } from "../../../lib/photoStore";
import { EMPTY_PROFILE, displayName, parseProfile, type WorkspaceProfile } from "../../../lib/profile";
import { overStored } from "../../../lib/workspacePrefs";
import { factStore } from "../usePropertyFacts";

const profileStore = withMemoryFallback(factStore);

export interface ProfileValue {
  profile: WorkspaceProfile;
  /** False until the right account's record has been read. Show nothing personal, and write nothing, before then. */
  isReady: boolean;
  /** The signed-in account; null when signed out. Only meaningful once `isReady`. */
  accountId: string | null;
  /** Their full name, or as much of it as is known; null when unknown. */
  name: string | null;
  updateProfile: (change: (current: WorkspaceProfile) => WorkspaceProfile) => void;
  /** Object URL of the uploaded photo; null when there is none. */
  photoUrl: string | null;
  /** Resolves with what went wrong, in words for the user, or null. */
  setPhoto: (file: File) => Promise<string | null>;
  removePhoto: () => Promise<string | null>;
}

const ProfileContext = createContext<ProfileValue | null>(null);

export function useProfile(): ProfileValue {
  const value = useContext(ProfileContext);
  if (value === null) throw new Error("useProfile must be used inside ProfileProvider");
  return value;
}

function readStored(accountId: string | null): WorkspaceProfile {
  try {
    return parseProfile(profileStore.getItem(profileKey(accountId)));
  } catch {
    return EMPTY_PROFILE;
  }
}

/** The account's photo as an object URL, released when it changes. */
function useProfilePhoto(accountId: string | null, isLoaded: boolean) {
  const [photo, setPhotoState] = useState<{ accountId: string | null; url: string } | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!isLoaded) return undefined;
    let isCurrent = true;
    let url: string | null = null;
    readPhoto(profilePhotoId(accountId)).then(
      (blob) => {
        if (!isCurrent) return;
        url = blob ? URL.createObjectURL(blob) : null;
        setPhotoState(url ? { accountId, url } : null);
      },
      // Storage is blocked: the initial is shown instead.
      () => isCurrent && setPhotoState(null),
    );
    return () => {
      isCurrent = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [accountId, isLoaded, version]);

  const setPhoto = useCallback(async (file: File) => {
    const problem = photoFileProblem(file);
    if (problem) return problem;
    try {
      await writePhoto(profilePhotoId(accountId), await resizePhoto(file));
    } catch {
      return "This photo could not be kept. It may be damaged, or this browser may be blocking storage.";
    }
    setVersion((current) => current + 1);
    return null;
  }, [accountId]);

  const removePhoto = useCallback(async () => {
    try {
      await deletePhoto(profilePhotoId(accountId));
    } catch {
      return "This browser did not let the photo be removed.";
    }
    setVersion((current) => current + 1);
    return null;
  }, [accountId]);

  // A photo belongs to the account it was read for, never to the one signed in since.
  return { photoUrl: photo?.accountId === accountId ? photo.url : null, setPhoto, removePhoto };
}

export default function ProfileProvider({ children }: { children: ReactNode }) {
  const { isLoaded, user } = useUser();
  const accountId = user?.id ?? null;
  const [stored, setStored] = useState<{ accountId: string | null; profile: WorkspaceProfile } | null>(null);
  const isReady = isLoaded && stored !== null && stored.accountId === accountId;
  const profile = isReady ? stored.profile : EMPTY_PROFILE;
  const latest = useRef({ profile, accountId, isReady });
  latest.current = { profile, accountId, isReady };

  useEffect(() => {
    if (!isLoaded) return undefined;
    const load = () => setStored({ accountId, profile: readStored(accountId) });
    const onStorage = (event: StorageEvent) => {
      if (event.key === profileKey(accountId) || event.key === null) load();
    };
    load();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [isLoaded, accountId]);

  const updateProfile = useCallback((change: (current: WorkspaceProfile) => WorkspaceProfile) => {
    const current = latest.current;
    if (!current.isReady) return;
    const next = change(current.profile);
    latest.current = { ...current, profile: next };
    setStored({ accountId: current.accountId, profile: next });
    try {
      const key = profileKey(current.accountId);
      profileStore.setItem(key, overStored(profileStore.getItem(key), next));
    } catch {
      // Storage is blocked: the profile lasts for this visit.
    }
  }, []);

  const { photoUrl, setPhoto, removePhoto } = useProfilePhoto(accountId, isLoaded);
  const name = isReady ? displayName(profile, user?.fullName ?? user?.firstName) : null;
  const value = useMemo<ProfileValue>(
    () => ({ profile, isReady, accountId, name, updateProfile, photoUrl, setPhoto, removePhoto }),
    [profile, isReady, accountId, name, updateProfile, photoUrl, setPhoto, removePhoto],
  );
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}
