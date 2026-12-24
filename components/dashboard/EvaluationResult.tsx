"use client";

/**
 * components/dashboard/EvaluationResult.tsx
 *
 * What the evaluation returned (components/dashboard/RunEvaluation.tsx):
 * the verdict, its figure, the reason, the next step and how sure it is.
 * Every line is the backend's own.
 */

import type { EvaluationResponse } from "../../lib/api/client";
import type { Verdict } from "../../lib/types";
import DisclaimerBanner from "../legal/DisclaimerBanner";
import { Notice, SecondaryButton } from "./cards";
import { COLORS, KEY_DRIVER_LABEL, SENTIMENT_STYLE, TYPE, VERDICT_SENTIMENT } from "./theme";
import { Meter, SourceNote } from "./ui";

const RULE = `1px solid ${COLORS.hairline}`;

export default function EvaluationResult({ result, onOpenReports }: { result: EvaluationResponse; onOpenReports: () => void }) {
  const { card } = result;
  const confidencePercent = Math.round(Number(result.confidence_score) * 100);
  const needsMortgageInfo = result.verdict === "insufficient_data" && result.key_driver === "missing_current_mortgage_data";
  return (
    <div className="ws-panel p-4 md:p-5">
      <p style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>{card.verdict_line}</p>
      <p className="mt-1" style={{ ...TYPE.figureLarge, lineHeight: 1.2, color: SENTIMENT_STYLE[VERDICT_SENTIMENT[result.verdict as Verdict] ?? "neutral"].fg }}>{card.number_line}</p>
      <p className="mt-3" style={{ ...TYPE.body, color: COLORS.ink }}>{card.reason_text}</p>
      <p className="mt-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Why: {KEY_DRIVER_LABEL[result.key_driver] ?? result.key_driver}</p>
      <p className="mt-4 pt-4" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink, borderTop: RULE }}>Next step: {card.next_step}</p>

      {needsMortgageInfo && (
        <Notice tone="warning" className="mt-4">Enter your current mortgage balance and rate in the form, then run it again.</Notice>
      )}

      <div className="mt-4 pt-4 flex items-center gap-3" style={{ borderTop: RULE }}>
        <span style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>Confidence</span>
        <div className="flex-1"><Meter percent={Number(result.confidence_score) * 100} thin /></div>
        <span style={{ ...TYPE.figure, fontSize: "14px", color: COLORS.ink }}>{confidencePercent}%</span>
      </div>
      <div className="mt-2">
        <SourceNote>
          Data as of {result.data_freshness_days} day{result.data_freshness_days === 1 ? "" : "s"} ago · calculation v{result.calculation_version} · saved to your Decision Journal (evaluation {result.evaluation_id.slice(0, 8)})
        </SourceNote>
      </div>
      <div className="no-print mt-4 mb-4">
        <SecondaryButton onClick={onOpenReports}>Go to Reports to download your Decision Journal</SecondaryButton>
      </div>
      <DisclaimerBanner variant="compact" onDark />
    </div>
  );
}
