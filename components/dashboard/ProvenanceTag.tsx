/**
 * components/dashboard/ProvenanceTag.tsx
 *
 * A small text tag saying where one fact or figure came from: the sync, the
 * user's own entry, an assumption, or an estimate. The words carry the
 * meaning; each kind also has its own mark and border style, so the four can
 * be told apart without colour.
 */

import type { CSSProperties } from "react";
import type { FigureProvenanceKind } from "../../lib/propertyFacts";
import { COLORS, TYPE, alpha } from "./theme";

interface KindStyle {
  label: string;
  mark: string;
  color: string;
  borderStyle: CSSProperties["borderStyle"];
}

const KIND_STYLE: Record<FigureProvenanceKind, KindStyle> = {
  synced: { label: "External data", mark: "●", color: COLORS.moss, borderStyle: "solid" },
  entered: { label: "Your figure", mark: "◆", color: COLORS.accent, borderStyle: "solid" },
  assumption: { label: "Assumption", mark: "◇", color: COLORS.accent, borderStyle: "dashed" },
  estimate: { label: "Estimate", mark: "≈", color: COLORS.slate, borderStyle: "dotted" },
};

interface ProvenanceTagProps {
  kind: FigureProvenanceKind;
  /** More exact wording than the kind's own name, e.g. "Filled from valuation". */
  label?: string;
  className?: string;
}

export default function ProvenanceTag({ kind, label, className = "" }: ProvenanceTagProps) {
  const style = KIND_STYLE[kind];
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap px-1.5 py-px ${className}`}
      style={{ ...TYPE.eyebrow, fontSize: "12px", lineHeight: 1.4, color: style.color, borderRadius: 6, border: `1px ${style.borderStyle} ${alpha(style.color, 0.5)}` }}
    >
      <span aria-hidden="true">{style.mark}</span>
      {label ?? style.label}
    </span>
  );
}
