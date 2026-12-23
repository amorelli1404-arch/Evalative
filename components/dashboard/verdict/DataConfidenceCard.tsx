"use client";

/**
 * components/dashboard/verdict/DataConfidenceCard.tsx
 *
 * How far the figures under the verdict can be trusted, kept apart from the
 * verdict itself: where the valuation came from, how many comparables stand
 * behind it, how old it is, which inputs are confirmed and what is missing.
 */

import { FIGURE_KINDS } from "../../../lib/figureKinds";
import { CONFIDENCE_LEVEL_LABEL, type ConfidenceLevel, type DataConfidence, type MeasureRating } from "../../../lib/dataConfidence";
import type { AssumptionOrigin, MissingInformationItem, VerdictAssumption } from "../../../lib/verdictSensitivity";
import { ASSUMPTION_FIELDS } from "../AssumptionsContext";
import { Card, TONE, type Tone } from "../cards";
import type { TabKey } from "../PremiumDashboard";
import { StatusDot } from "../states";
import Term from "../Term";
import { COLORS, TYPE, alpha } from "../theme";
import { Disclosure, TextAction, formatCurrency } from "../ui";
import { useIsSampleHome } from "../workspace/useOpenProperty";

export const LEVEL_TONE: Record<ConfidenceLevel, Tone> = { high: "positive", medium: "warning", low: "negative", sample: "warning" };
const RATING_COLOR: Record<MeasureRating, string> = { good: COLORS.moss, fair: COLORS.ochre, poor: COLORS.clay, unknown: COLORS.slate };
const RATING_WORD: Record<MeasureRating, string> = { good: "Strong", fair: "Adequate", poor: "Weak", unknown: "Not known" };
const ORIGIN_COLOR: Record<AssumptionOrigin, string> = { live: COLORS.moss, entered: COLORS.ink, default: COLORS.ochre };

function originLabel(origin: AssumptionOrigin, isSampleHome: boolean): string {
  if (origin === "live") return FIGURE_KINDS.external.label;
  if (origin === "entered") return FIGURE_KINDS.yours.label;
  return FIGURE_KINDS[isSampleHome ? "sample" : "estimate"].label;
}
const RULE = `1px solid ${COLORS.hairline}`;

function formatAssumption({ value, unit }: VerdictAssumption): string {
  if (unit === "percent") return `${Number(value.toFixed(3))}%`;
  if (unit === "years") return `${value} years`;
  const suffix = unit === "currency_per_month" ? "/mo" : unit === "currency_per_year" ? "/yr" : "";
  return `${formatCurrency(value)}${suffix}`;
}

/** The field's name without its unit, which the value already carries. */
const assumptionLabel = (key: VerdictAssumption["key"]) => ASSUMPTION_FIELDS[key].label.replace(/ \([^)]*\)$/, "");

function Measures({ confidence }: { confidence: DataConfidence }) {
  return (
    <dl>
      {confidence.measures.map((measure, index) => (
        <div key={measure.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2.5" style={{ borderTop: index === 0 ? undefined : RULE }}>
          <dt className="basis-44" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{measure.label}</dt>
          <dd className="min-w-0 flex-1 basis-40" style={{ ...TYPE.body, lineHeight: 1.45, color: COLORS.ink }}>{measure.value}</dd>
          <dd className="flex items-baseline gap-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
            <StatusDot color={RATING_COLOR[measure.rating]} className="translate-y-[-1px]" />
            {RATING_WORD[measure.rating]}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function MissingList({ items, onNavigate }: { items: MissingInformationItem[]; onNavigate: (tab: TabKey) => void }) {
  if (items.length === 0) return <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>Nothing the verdict needs is missing.</p>;
  return (
    <ul>
      {items.map((item, index) => (
        <li key={item.key} className="flex items-baseline justify-between gap-4 py-2.5" style={{ borderTop: index === 0 ? undefined : RULE }}>
          <span className="min-w-0">
            <span className="block" style={{ ...TYPE.body, fontWeight: 500, lineHeight: 1.45, color: COLORS.ink }}>{item.label}</span>
            <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{item.whyItMatters}</span>
          </span>
          <TextAction onClick={() => onNavigate(item.tab)} className="no-print shrink-0">Review<span className="sr-only">: {item.label}</span></TextAction>
        </li>
      ))}
    </ul>
  );
}

function InputList({ assumptions }: { assumptions: VerdictAssumption[] }) {
  const isSampleHome = useIsSampleHome();
  return (
    <dl className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-8">
      {assumptions.map((assumption) => (
        <div key={assumption.key} className="flex items-baseline justify-between gap-4 py-2" style={{ borderBottom: RULE }}>
          <dt style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{assumptionLabel(assumption.key)}</dt>
          <dd className="text-right">
            <span className="block tabular-nums" style={{ ...TYPE.body, lineHeight: 1.4, color: COLORS.ink }}>{formatAssumption(assumption)}</span>
            <span className="block" style={{ ...TYPE.source, color: ORIGIN_COLOR[assumption.origin] }}>{originLabel(assumption.origin, isSampleHome)}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

const SUBHEAD = { ...TYPE.fieldLabel, fontWeight: 600, color: COLORS.inkMuted };

interface DataConfidenceCardProps {
  confidence: DataConfidence;
  /** What the valuation's own reliability band means here. */
  reliabilityDetail: string;
  missing: MissingInformationItem[];
  assumptions: VerdictAssumption[];
  onNavigate: (tab: TabKey) => void;
}

export default function DataConfidenceCard({ confidence, reliabilityDetail, missing, assumptions, onNavigate }: DataConfidenceCardProps) {
  const { fg } = TONE[LEVEL_TONE[confidence.level]];
  const untouched = assumptions.filter((assumption) => assumption.origin === "default").length;
  return (
    <Card
      title={<Term term="dataConfidence">Data confidence</Term>}
      titleId="data-confidence-title"
      description={`This is about the evidence, not the purchase: a high score on weak data is still weak. ${reliabilityDetail}`}
      action={<span className="px-2 py-0.5" style={{ ...TYPE.fieldLabel, fontWeight: 600, color: fg, borderRadius: 6, backgroundColor: alpha(fg, 0.12) }}>{CONFIDENCE_LEVEL_LABEL[confidence.level]}</span>}
    >
      <div className="grid lg:grid-cols-2 gap-x-10 gap-y-6">
        <div>
          <p className="mb-1" style={SUBHEAD}>What it rests on</p>
          <Measures confidence={confidence} />
        </div>
        <div>
          <p className="mb-1" style={SUBHEAD}>Missing or unchecked</p>
          <MissingList items={missing} onNavigate={onNavigate} />
        </div>
      </div>
      <Disclosure summary={`The ${assumptions.length} inputs behind this verdict${untouched > 0 ? ` · ${untouched} not checked yet` : ""}`}>
        <InputList assumptions={assumptions} />
        <TextAction onClick={() => onNavigate("financial")} className="no-print mt-3">Change these</TextAction>
      </Disclosure>
      <Disclosure summary="How data confidence is worked out">
        Each measure is rated strong, adequate or weak: a model confidence of 80% or more is strong and under 50% weak; five or more
        comparables is strong and fewer than three weak; a valuation up to 30 days old is strong and over 90 days weak. The level is the
        average of the {confidence.measuredCount} of {confidence.measures.length} measures that could be made. One that could not be made is left out, not
        counted against the property.
      </Disclosure>
    </Card>
  );
}
