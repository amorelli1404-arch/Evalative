"use client";

/**
 * components/dashboard/useReportLayout.ts
 *
 * What the user chose to print for one home (rules in lib/reportLayout.ts),
 * and that home's kitchen plan as the report prints it. Both are read from
 * this browser after mount, so the server-rendered page and the first
 * browser render agree.
 */

import { useCallback, useEffect, useState } from "react";
import { readKitchenPlan } from "../../lib/kitchenRenovation/planStorage";
import type { ReportSectionId } from "../../lib/reportDocument";
import { buildReportKitchen, type ReportKitchen } from "../../lib/reportKitchen";
import { EMPTY_REPORT_LAYOUT, readReportLayout, withSectionHidden, withSectionNote, writeReportLayout, type ReportLayout } from "../../lib/reportLayout";
import { browserStore } from "./usePersistedAssumptions";

export interface ReportLayoutState {
  layout: ReportLayout;
  setHidden: (id: ReportSectionId, isHidden: boolean) => void;
  setNote: (id: ReportSectionId, note: string) => void;
  setIncludeKitchen: (include: boolean) => void;
  /** False when the browser refused to keep the choices; they still apply to this visit. */
  isKept: boolean;
}

export function useReportLayout(propertyId: string | null): ReportLayoutState {
  const [layout, setLayout] = useState<ReportLayout>(EMPTY_REPORT_LAYOUT);
  const [isKept, setIsKept] = useState(true);

  useEffect(() => {
    setLayout(readReportLayout(browserStore, propertyId));
    setIsKept(true);
  }, [propertyId]);

  const replace = useCallback((next: ReportLayout) => {
    setLayout(next);
    setIsKept(writeReportLayout(browserStore, propertyId, next));
  }, [propertyId]);

  const setHidden = useCallback((id: ReportSectionId, isHidden: boolean) => replace(withSectionHidden(layout, id, isHidden)), [layout, replace]);
  const setNote = useCallback((id: ReportSectionId, note: string) => replace(withSectionNote(layout, id, note)), [layout, replace]);
  const setIncludeKitchen = useCallback((include: boolean) => replace({ ...layout, includeKitchen: include }), [layout, replace]);

  return { layout, setHidden, setNote, setIncludeKitchen, isKept };
}

/** The home's kitchen plan, ready to print. Null when there is none or nothing in it can be priced. */
export function useReportKitchen(propertyId: string | null): ReportKitchen | null {
  const [kitchen, setKitchen] = useState<ReportKitchen | null>(null);

  useEffect(() => {
    const read = () => setKitchen(buildReportKitchen(readKitchenPlan(browserStore, propertyId)));
    read();
    // Fires when the plan is changed in another tab.
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, [propertyId]);

  return kitchen;
}
