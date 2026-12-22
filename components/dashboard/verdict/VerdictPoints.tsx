"use client";

/**
 * components/dashboard/verdict/VerdictPoints.tsx
 *
 * What speaks for the purchase and what speaks against it. Each point has a
 * short title, the evidence with its figures, what it means, and the way to
 * the view where it can be looked into (lib/verdictRisks.ts).
 */

import type { ReactNode } from "react";
import { RISK_GRADE_LABEL, type RiskGrade } from "../../../lib/riskGrade";
import type { VerdictPoint } from "../../../lib/verdictRisks";
import { Card, TONE, type Tone } from "../cards";
import type { TabKey } from "../PremiumDashboard";
import Term from "../Term";
import { COLORS, TYPE, alpha } from "../theme";
import { Disclosure, TextAction } from "../ui";

export const RISK_TONE: Record<RiskGrade, Tone> = { low: "positive", moderate: "warning", high: "negative" };

function PointMark({ tone, children }: { tone: Tone; children: string }) {
  const { fg } = TONE[tone];
  return (
    <span
      aria-hidden="true"
      className="mt-0.5 inline-flex shrink-0 items-center justify-center"
      style={{ width: 22, height: 22, borderRadius: 6, fontSize: 14, fontWeight: 700, lineHeight: 1, color: fg, backgroundColor: alpha(fg, 0.14) }}
    >
      {children}
    </span>
  );
}

/** Side by side where there is room, so a short list and a long one take the same height. */
function PointList({ points, tone, onNavigate }: { points: VerdictPoint[]; tone: Tone; onNavigate: (tab: TabKey) => void }) {
  return (
    <ul className="grid gap-x-10 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
      {points.map((point) => (
        <li key={point.id} className="flex gap-3">
          <PointMark tone={tone}>{tone === "positive" ? "+" : "!"}</PointMark>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-4">
              <p style={{ ...TYPE.body, fontWeight: 600, lineHeight: 1.45, color: COLORS.ink }}>{point.title}</p>
              <TextAction onClick={() => onNavigate(point.view)} className="no-print shrink-0">Review<span className="sr-only">: {point.title}</span></TextAction>
            </div>
            <p className="mt-0.5" style={{ ...TYPE.body, lineHeight: 1.5, color: COLORS.ink }}>{point.evidence}</p>
            <p className="mt-0.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{point.meaning}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>{children}</p>;
}

export function StrengthsCard({ points, onNavigate }: { points: VerdictPoint[]; onNavigate: (tab: TabKey) => void }) {
  return (
    <Card title="Strongest positives" titleId="strengths-title" description={points.length === 0 ? "Nothing counts in its favor yet at these numbers." : undefined}>
      {points.length > 0 && <PointList points={points} tone="positive" onNavigate={onNavigate} />}
    </Card>
  );
}

const MAIN_SHOWN = 3;

interface RisksCardProps {
  points: VerdictPoint[];
  /** Null until a price is entered: a grade on the starting figure would not be about this home. */
  grade: RiskGrade | null;
  onNavigate: (tab: TabKey) => void;
}

export function RisksCard({ points, grade, onNavigate }: RisksCardProps) {
  const signs = points.filter((point) => point.isWarningSign).length;
  const rest = points.slice(MAIN_SHOWN);
  const badge = grade === null ? null : TONE[RISK_TONE[grade]].fg;
  return (
    <Card
      title="Main risks"
      titleId="risks-title"
      action={grade !== null && badge !== null ? (
        <span className="px-2 py-0.5" style={{ ...TYPE.fieldLabel, fontWeight: 600, color: badge, borderRadius: 6, backgroundColor: alpha(badge, 0.12) }}>
          {RISK_GRADE_LABEL[grade]} risk · {signs} of 5 warning signs
        </span>
      ) : undefined}
    >
      {points.length === 0 ? <Empty>No material risks flagged at these numbers.</Empty> : <PointList points={points.slice(0, MAIN_SHOWN)} tone="negative" onNavigate={onNavigate} />}
      {rest.length > 0 && (
        <Disclosure isOpenInPrint summary={`${rest.length} more`}><PointList points={rest} tone="warning" onNavigate={onNavigate} /></Disclosure>
      )}
      {grade === null ? (
        <p className="mt-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Risk is graded once the asking price is entered.</p>
      ) : (
        <Disclosure summary="How the risk grade is worked out">
          Five signs are checked: monthly cash flow below zero, net income under 1.20x the mortgage payments (<Term term="dscr">debt cover</Term>), an asking
          price more than 3% above the estimated value, a loan above 80% of the price (<Term term="ltv">loan size</Term>), and no
          allowance for empty months (<Term term="vacancyAllowance">vacancy allowance</Term>). Each adds one point, or two when severe. Two points is Moderate,
          five is High. These thresholds are Evalative&apos;s own judgment, not a market standard, and the grade does not change the
          verdict score.
        </Disclosure>
      )}
    </Card>
  );
}
