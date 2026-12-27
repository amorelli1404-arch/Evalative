"use client";

/**
 * components/dashboard/useReportLayout.ts
 *
 * What the user chose to print for one property (rules in
 * lib/reportLayout.ts). It is read from this browser after mount, so the
 * server-rendered page and the first browser render agree.
 */

import { useCallback, useEffect, useState } from "react";
import { onStoredChange } from "../../lib/agency/workspaceStorage";
import { reportLayoutKey } from "../../lib/propertySlots";
import type { ReportSectionId } from "../../lib/reportDocument";
import { EMPTY_REPORT_LAYOUT, readReportLayout, withSectionHidden, withSectionNote, writeReportLayout, type ReportLayout } from "../../lib/reportLayout";
import { browserStore } from "./usePersistedAssumptions";

export interface ReportLayoutState {
  layout: ReportLayout;
  setHidden: (id: ReportSectionId, isHidden: boolean) => void;
  setNote: (id: ReportSectionId, note: string) => void;
  /** False when the browser refused to keep the choices; they still apply to this visit. */
  isKept: boolean;
}

export function useReportLayout(propertyId: string | null): ReportLayoutState {
  const [layout, setLayout] = useState<ReportLayout>(EMPTY_REPORT_LAYOUT);
  const [isKept, setIsKept] = useState(true);

  useEffect(() => {
    const read = () => setLayout(readReportLayout(browserStore, propertyId));
    read();
    setIsKept(true);
    return onStoredChange((key) => key === reportLayoutKey(propertyId), read);
  }, [propertyId]);

  const replace = useCallback((next: ReportLayout) => {
    setLayout(next);
    setIsKept(writeReportLayout(browserStore, propertyId, next));
  }, [propertyId]);

  const setHidden = useCallback((id: ReportSectionId, isHidden: boolean) => replace(withSectionHidden(layout, id, isHidden)), [layout, replace]);
  const setNote = useCallback((id: ReportSectionId, note: string) => replace(withSectionNote(layout, id, note)), [layout, replace]);

  return { layout, setHidden, setNote, isKept };
}
