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
import { COLORS, TYPE } from "./theme";

interface KindStyle {
  label: string;
  mark: string;
  color: string;
  borderStyle: CSSProperties["borderStyle"];
}

const KIND_STYLE: Record<FigureProvenanceKind, KindStyle> = {
  synced: { label: "Synced", mark: "●", color: COLORS.moss, borderStyle: "solid" },
  entered: { label: "You entered", mark: "◆", color: COLORS.accent, borderStyle: "solid" },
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
      className={`inline-flex items-center gap-1 whitespace-nowrap px-1.5 py-0.5 ${className}`}
      style={{ ...TYPE.eyebrow, lineHeight: 1.4, color: style.color, border: `1px ${style.borderStyle} ${style.color}` }}
    >
      <span aria-hidden="true">{style.mark}</span>
      {label ?? style.label}
    </span>
  );
}
