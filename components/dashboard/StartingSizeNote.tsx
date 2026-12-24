"use client";

/**
 * components/dashboard/StartingSizeNote.tsx
 *
 * The comparables are scaled by the living area, so where a home's own is
 * not known, the starting size used instead is named beside the figures it
 * scales: on the overview and on the full valuation.
 */

import type { PanelProps } from "./PremiumDashboard";
import { COLORS, TYPE } from "./theme";
import { TextAction } from "./ui";
import type { ValuationEvidence } from "./useValuationEvidence";

interface StartingSizeNoteProps extends Pick<PanelProps, "onNavigate"> {
  evidence: ValuationEvidence;
  sqft: number;
}

export default function StartingSizeNote({ evidence, sqft, onNavigate }: StartingSizeNoteProps) {
  if (!evidence.isStartingArea || evidence.compRange === null) return null;
  return (
    <p className="mt-3" style={{ ...TYPE.caption, color: COLORS.ochre }}>
      This home&apos;s living area is not known yet, so the similar homes are scaled to a starting size of {sqft.toLocaleString("en-US")} sq ft.{" "}
      <TextAction onClick={() => onNavigate("financial")} className="no-print">Enter the living area</TextAction>
    </p>
  );
}
