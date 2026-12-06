"use client";

import { COLORS, FONT_FAMILY } from "../../lib/design-tokens";
import { useDecisionJournal } from "../../lib/api/hooks";

const SCENARIO_LABELS: Record<string, string> = {
  renovation_roi: "Renovation ROI",
  sell_vs_rent: "Sell vs. Rent",
  rent_vs_buy: "Rent vs. Buy",
  refinance: "Refinance",
};

function formatShownAt(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

type Props = {
  propertyId: string;
};

export default function DecisionHistory({ propertyId }: Props) {
  const { entries, isLoading, error, refresh } = useDecisionJournal(propertyId);

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <h3 className="text-lg" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
          Decision history
        </h3>
        <button
          onClick={() => refresh()}
          className="text-xs underline"
          style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}
        >
          Refresh
        </button>
      </div>
      <p className="text-sm mb-6" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Every real evaluation you've run on this property, exactly as it was shown to you at the time -- this list
        doesn't change even if our models improve later. "Outcome" fills in automatically once there's been enough
        time to check a prediction against what actually happened; that reconciliation job hasn't run on any entry
        yet, so every entry currently shows as pending.
      </p>

      {isLoading && (
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Loading history...</p>
      )}
      {error && (
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.clay }}>Could not load decision history. Please refresh.</p>
      )}
      {entries && entries.length === 0 && (
        <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
          No real evaluations yet -- run one from Financial &amp; ROI, Capital Decision, or Refinance to see it here.
        </p>
      )}

      <div className="flex flex-col gap-3">
        {entries?.map((entry) => (
          <div key={entry.id} className="rounded-sm border p-4" style={{ borderColor: COLORS.hairline }}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] uppercase tracking-wide px-2 py-0.5 rounded-sm" style={{ backgroundColor: COLORS.goldSoft, color: COLORS.ink, fontFamily: FONT_FAMILY.body, letterSpacing: "0.05em" }}>
                {SCENARIO_LABELS[entry.scenario_type] ?? entry.scenario_type}
              </span>
              <span className="text-xs" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.inkMuted }}>
                {formatShownAt(entry.shown_at)}
              </span>
            </div>
            <div className="text-base mb-1" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink }}>
              {entry.card_verdict_line}
            </div>
            <p className="text-sm mb-1" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.ink }}>
              {entry.card_number_line}
            </p>
            <p className="text-sm leading-relaxed mb-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              {entry.card_reason_text}
            </p>
            <div className="h-px mb-3" style={{ backgroundColor: COLORS.hairline }} />
            {entry.reconciliation_status === "reconciled" && entry.actual_outcome_summary ? (
              <div>
                <span className="text-[10px] uppercase tracking-wide block mb-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.05em" }}>
                  Outcome
                </span>
                <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{entry.actual_outcome_summary}</p>
              </div>
            ) : (
              <p className="text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                Outcome: pending -- too early to check this prediction against what actually happened.
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
