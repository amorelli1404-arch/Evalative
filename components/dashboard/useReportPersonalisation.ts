"use client";

/**
 * components/dashboard/useReportPersonalisation.ts
 *
 * The user's own details and notes for reports (rules in
 * lib/reportPersonalisation.ts), kept in this browser. Details are shared by
 * every report; notes belong to one property. Read after mount, so the
 * server-rendered page and the first browser render agree.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { onStoredChange, workspaceStorage, type WorkspaceStorage } from "../../lib/agency/workspaceStorage";
import {
  EMPTY_BRANDING_DRAFT,
  normaliseBranding,
  notesStorageKey,
  readBrandingDraft,
  readNotes,
  writeBrandingDraft,
  writeNotes,
  type BrandingDraft,
  type BrandingField,
  type BrandingResult,
} from "../../lib/reportPersonalisation";

export interface ReportPersonalisationState {
  draft: BrandingDraft;
  setField: (field: BrandingField, value: string) => void;
  /** The usable details and one message per field that cannot be used. */
  result: BrandingResult;
  notes: string;
  setNotes: (notes: string) => void;
  includeNotes: boolean;
  setIncludeNotes: (include: boolean) => void;
  /** False when the browser refused to keep them; they still apply to this visit. */
  isKept: boolean;
}

/** Tells the other places on the page that show the agency's name; the storage event only reaches other tabs. */
const BRANDING_CHANGED_EVENT = "evalative:branding-changed";

/** Null when the browser is blocking storage. */
function browserStore(): WorkspaceStorage | null {
  try {
    return typeof window === "undefined" || !window.localStorage ? null : workspaceStorage;
  } catch {
    return null;
  }
}

export function useReportPersonalisation(propertyId: string | null): ReportPersonalisationState {
  const [draft, setDraft] = useState<BrandingDraft>(EMPTY_BRANDING_DRAFT);
  const [notes, setNotesState] = useState("");
  const [includeNotes, setIncludeNotes] = useState(false);
  const [isKept, setIsKept] = useState(true);

  useEffect(() => {
    const load = () => {
      const store = browserStore();
      if (store) setDraft(readBrandingDraft(store));
    };
    load();
    window.addEventListener(BRANDING_CHANGED_EVENT, load);
    window.addEventListener("storage", load);
    return () => {
      window.removeEventListener(BRANDING_CHANGED_EVENT, load);
      window.removeEventListener("storage", load);
    };
  }, []);

  // Another property's notes must never show while this one's load.
  useEffect(() => {
    const read = () => {
      const store = browserStore();
      setNotesState(store ? readNotes(store, propertyId) : "");
    };
    read();
    return onStoredChange((key) => key === notesStorageKey(propertyId), read);
  }, [propertyId]);

  // Storage is written outside the state updater: an updater must stay free of side effects.
  const setField = useCallback(
    (field: BrandingField, value: string) => {
      const next = { ...draft, [field]: value };
      setDraft(next);
      const store = browserStore();
      const isStored = store ? writeBrandingDraft(store, next) : false;
      setIsKept(isStored);
      if (isStored) window.dispatchEvent(new Event(BRANDING_CHANGED_EVENT));
    },
    [draft],
  );

  const setNotes = useCallback(
    (value: string) => {
      setNotesState(value);
      const store = browserStore();
      setIsKept(store ? writeNotes(store, propertyId, value) : false);
    },
    [propertyId],
  );

  const result = useMemo(() => normaliseBranding(draft), [draft]);
  return { draft, setField, result, notes, setNotes, includeNotes, setIncludeNotes, isKept };
}
