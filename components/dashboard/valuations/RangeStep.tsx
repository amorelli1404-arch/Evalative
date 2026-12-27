"use client";

/**
 * components/dashboard/valuations/RangeStep.tsx
 *
 * Step four: the value range, the sales it is made of and how strong the
 * evidence is, with the rule and the finding for every part of the rating.
 */

import type { Valuation, ValuationStep } from "../../../lib/valuations";
import { EVIDENCE_LEVELS, MIN_SALES, adjustedPrice, evidenceOf, rangeGapStep, totalAdjustment, usedSales, valueRange, type Evidence, type EvidenceLevel, type EvidenceRule } from "../../../lib/valuationRange";
import { Card, Notice, SecondaryButton, StatGrid, StatTile, type Tone } from "../cards";
import { COLORS, TYPE } from "../theme";
import { DataTable, SourceNote, formatCurrency, formatSignedCurrency, type DataTableColumn } from "../ui";
import RangeChart from "./RangeChart";

const LEVEL_TONE: Record<EvidenceLevel, Tone> = { strong: "positive", moderate: "neutral", limited: "warning" };
const LEVEL_COLOR: Record<EvidenceLevel, string> = { strong: COLORS.moss, moderate: COLORS.ink, limited: COLORS.ochre };

const RULE_COLUMNS: DataTableColumn<EvidenceRule>[] = [
  { key: "rule", label: "Rule", isRowHeader: true, minWidth: 170, cell: ({ label }) => <span style={{ ...TYPE.body, fontWeight: 600 }}>{label}</span> },
  { key: "found", label: "This valuation", cell: ({ found }) => <span style={TYPE.body}>{found}</span> },
  { key: "strong", label: "Strong", cell: ({ strong }) => <span style={TYPE.body}>{strong}</span> },
  { key: "moderate", label: "Moderate", cell: ({ moderate }) => <span style={TYPE.body}>{moderate}</span> },
  { key: "level", label: "Rating", cell: ({ level }) => <span style={{ ...TYPE.body, fontWeight: 600, color: LEVEL_COLOR[level] }}>{EVIDENCE_LEVELS[level]}</span> },
];

function EvidenceCard({ evidence }: { evidence: Evidence }) {
  return (
    <Card title={`Evidence: ${EVIDENCE_LEVELS[evidence.level]}`} titleId="evidence-title" description="The lowest of the five ratings below. Anything under Moderate is Limited.">
      <div className="min-w-0 overflow-x-auto"><DataTable caption="How the evidence is rated" mobile="stack" columns={RULE_COLUMNS} rows={evidence.rules} rowKey={({ key }) => key} /></div>
    </Card>
  );
}

export function NoRange({ valuation, onOpen }: { valuation: Valuation; onOpen: (step: ValuationStep) => void }) {
  const step = rangeGapStep(valuation);
  const count = usedSales(valuation).length;
  return (
    <Notice tone="warning" title="No value range yet" actions={<SecondaryButton size="md" onClick={() => onOpen(step)}>Go to {step}</SecondaryButton>}>
      <p style={{ ...TYPE.body, color: COLORS.ink }}>The range needs at least {MIN_SALES} included homes that sold. You have {count}.{step === "adjustments" && " Include one you left out, or add another."}</p>
    </Notice>
  );
}

export default function RangeStep({ valuation, today, onOpen }: { valuation: Valuation; today: string; onOpen: (step: ValuationStep) => void }) {
  const result = valueRange(valuation);
  const evidence = evidenceOf(valuation, today);
  if (result.status !== "ok" || evidence === null) return <NoRange valuation={valuation} onOpen={onOpen} />;
  const { range } = result;
  const rows = [...usedSales(valuation)].sort((a, b) => adjustedPrice(a) - adjustedPrice(b)).map((sale) => {
    const total = totalAdjustment(sale);
    return { id: sale.id, label: sale.address, value: adjustedPrice(sale), ...(total !== 0 && { before: sale.price, detail: `${formatSignedCurrency(total)} adjusted` }) };
  });
  return (
    <div className="flex flex-col gap-5">
      <StatGrid label="Estimated value range" minWidth={190}>
        <StatTile label="Lowest adjusted sale">{formatCurrency(range.low)}</StatTile>
        <StatTile label="Midpoint" isMain detail={`Median of ${range.count} sales`}>{formatCurrency(range.midpoint)}</StatTile>
        <StatTile label="Highest adjusted sale">{formatCurrency(range.high)}</StatTile>
        <StatTile label="Evidence" tone={LEVEL_TONE[evidence.level]} detail="Rules below">{EVIDENCE_LEVELS[evidence.level]}</StatTile>
      </StatGrid>
      <Card title="Where the range comes from" titleId="range-chart-title" description="Each sale you included, lowest adjusted price first.">
        <RangeChart range={range} rows={rows} label="Adjusted price of each sale against the value range" dotLabel="Adjusted price" />
      </Card>
      <EvidenceCard evidence={evidence} />
      <SourceNote>A comparative market analysis from the sales and adjustments you entered. It is an estimate, not an appraisal.</SourceNote>
    </div>
  );
}
