"use client";

/**
 * components/dashboard/marketParts.tsx
 *
 * Small pieces the market, valuation and neighborhood views share: the tag
 * naming the area a figure covers, the words in place of a figure nobody
 * reported, one observation with its evidence, and the key to the map.
 */

import type { ReactNode } from "react";
import type { FindingTone, MarketFinding } from "../../lib/marketInterpretation";
import { MARK_COLOR, MARK_PATH, type MarkKind } from "./mapMarks";
import { COLORS, TYPE } from "./theme";

/** A place on a map, beside words that say which. */
export function PlaceIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" className="shrink-0">
      <path d="M12 21.5c4-4.4 6.5-7.9 6.5-11.3a6.5 6.5 0 1 0-13 0c0 3.4 2.5 6.9 6.5 11.3z" />
      <circle cx="12" cy="10" r="2.2" />
    </svg>
  );
}

/** Which area the figures in a card cover, so a state-wide trend is never read as this street's. */
export function ScopeTag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1" style={{ ...TYPE.source, lineHeight: 1.3, fontWeight: 500, color: COLORS.inkMuted, backgroundColor: COLORS.raised, borderRadius: 8 }}>
      <PlaceIcon />
      <span><span className="sr-only">Area covered: </span>{children}</span>
    </span>
  );
}

/** Stands where a figure would, at the size of text, so a gap is never mistaken for a value. */
export function MissingFigure({ children = "Not available" }: { children?: ReactNode }) {
  return <span style={{ ...TYPE.body, fontWeight: 500, letterSpacing: 0, color: COLORS.inkMuted }}>{children}</span>;
}

/** Each reading in words, with a mark whose shape differs too. */
const TONE_COPY: Record<FindingTone, { label: string; mark: string; color: string }> = {
  positive: { label: "Favorable", mark: "▲", color: COLORS.moss },
  neutral: { label: "Neutral", mark: "●", color: COLORS.slate },
  caution: { label: "Worth watching", mark: "◆", color: COLORS.ochre },
  risk: { label: "Not favorable", mark: "▼", color: COLORS.clay },
};

export function Finding({ finding }: { finding: MarketFinding }) {
  const tone = TONE_COPY[finding.tone];
  return (
    <>
      <p className="flex items-center gap-2" style={{ ...TYPE.fieldLabel, color: tone.color }}>
        <span aria-hidden="true" style={{ fontSize: 10 }}>{tone.mark}</span>
        {tone.label}
      </p>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
        <h4 style={{ ...TYPE.body, fontWeight: 600, lineHeight: 1.4, color: COLORS.ink }}>{finding.title}</h4>
        {finding.caution && <span style={{ ...TYPE.caption, fontWeight: 500, color: COLORS.ochre }}>{finding.caution}</span>}
      </div>
      <p className="mt-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{finding.meaning}</p>
      <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.ink }}>
        <span style={{ color: COLORS.inkMuted }}>Evidence: </span>
        {finding.evidence}
      </p>
    </>
  );
}

/** A map mark drawn in a list or a key, the same shape and color as on the map. */
export function ListingMark({ kind, size = 14, isOutlined = false }: { kind: MarkKind; size?: number; isOutlined?: boolean }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="-2 -2 28 28" className="shrink-0">
      <path d={MARK_PATH[kind]} fill={MARK_COLOR[kind]} fillRule="evenodd" stroke={isOutlined ? COLORS.ink : "none"} strokeWidth={3} strokeLinejoin="round" paintOrder="stroke" />
    </svg>
  );
}

/** What each mark on the map stands for. */
export function MapKey({ items, className = "" }: { items: readonly { kind: MarkKind; label: string }[]; className?: string }) {
  return (
    <ul aria-label="Map key" className={`flex flex-wrap items-center gap-x-4 gap-y-1 ${className}`}>
      {items.map((item) => (
        <li key={item.kind} className="inline-flex items-center gap-1.5" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
          <ListingMark kind={item.kind} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
