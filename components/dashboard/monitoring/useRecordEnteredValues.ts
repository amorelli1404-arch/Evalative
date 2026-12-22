"use client";

/**
 * components/dashboard/monitoring/useRecordEnteredValues.ts
 *
 * Keeps the prices the user saves for homes in this browser, so a later
 * visit can show how they changed (rules in lib/monitoring.ts). Mount it once
 * in the workspace shell: a price saved from any view is then recorded.
 */

import { useEffect } from "react";
import { recordEnteredPrices } from "../../../lib/monitoring";
import { useLocalPortfolio } from "../useLocalPortfolio";
import { MONITORING_CHANGED_EVENT, monitoringStore } from "./monitoringStore";

export function useRecordEnteredValues(): void {
  const { properties } = useLocalPortfolio();
  useEffect(() => {
    if (recordEnteredPrices(monitoringStore, properties, new Date())) window.dispatchEvent(new Event(MONITORING_CHANGED_EVENT));
  }, [properties]);
}
