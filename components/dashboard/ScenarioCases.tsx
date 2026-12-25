"use client";

/**
 * components/dashboard/ScenarioCases.tsx
 *
 * The same deal as a conservative, an expected and an optimistic case, on
 * three cards that list the same figures in the same order. What only some
 * readers compare sits in a table behind a disclosure. Figures come from
 * calculateScenarioCases; nothing is computed here.
 */

import { useMemo } from "react";
import { CASE_LABEL } from "../../lib/caseSpread";
import { formatPercent } from "../../lib/chartScale";
import {
  calculateScenarioCases,
  scenarioCaseInputs,
  type InvestmentScenarioInputs,
  type InvestmentScenarioOutput,
  type ScenarioCase,
} from "../../lib/premiumTypes";
import { CaseMark } from "./caseStyle";
import CaseSpreadFields from "./CaseSpreadFields";
import { ADVANCED_TITLE } from "../../lib/decisionFigures";
import { Card, ChangingFigure, TONE, signTone } from "./cards";
import { formatPayback, yearCount } from "./ModelResults";
import { COLORS, TYPE } from "./theme";
import { DataTable, Disclosure, SectionHeader, formatCurrency, formatSignedCurrency, type DataTableColumn } from "./ui";
import type { CaseSpreadControl } from "./useCaseSpread";

const CASES: readonly ScenarioCase[] = ["pessimistic", "base", "optimistic"];
const MORE_TABLE_MIN_WIDTH_PX = 460;

interface MoreRow {
  key: string;
  label: string;
  value: (output: InvestmentScenarioOutput) => string;
}

const MORE_ROWS: MoreRow[] = [
  { key: "payback", label: "Years for rent to pay you back", value: (output) => formatPayback(output.breakevenYears) },
  { key: "equity", label: "The part you own at the sale", value: (output) => formatCurrency(output.totalEquityAtExit) },
  { key: "proceeds", label: "Money left from the sale", value: (output) => formatCurrency(output.netSaleProceedsAtExit) },
];

function CaseFigure({ label, value, color = COLORS.ink }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <dt style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{label}</dt>
      <dd className="text-right tabular-nums whitespace-nowrap" style={{ ...TYPE.caption, fontWeight: 500, color }}>{value}</dd>
    </div>
  );
}

function KeyAssumptions({ inputs }: { inputs: InvestmentScenarioInputs }) {
  const assumptions = [
    ["Value growth", `${formatPercent(inputs.annualAppreciationPercent, 2)}/yr`],
    ["Rent", `${formatCurrency(inputs.monthlyRent)}/mo`],
    ["Maintenance", `${formatPercent(inputs.annualMaintenancePercent, 2)} of value/yr`],
    ["Property tax", `${formatPercent(inputs.annualPropertyTaxPercent, 2)}/yr`],
  ] as const;
  return (
    <div className="mt-3 p-3" style={{ backgroundColor: COLORS.inset, borderRadius: "var(--ws-radius)" }}>
      <p className="mb-1.5" style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>Key figures</p>
      {/* Name and figure side by side while three narrow cards share the row. */}
      <dl className="grid grid-cols-2 md:grid-cols-1 xl:grid-cols-2 gap-x-4 gap-y-1.5">
        {assumptions.map(([label, value]) => (
          <div key={label} className="min-w-0 md:max-xl:flex md:max-xl:flex-wrap md:max-xl:justify-between md:max-xl:gap-x-3">
            <dt style={{ ...TYPE.source, color: COLORS.inkMuted }}>{label}</dt>
            <dd className="tabular-nums" style={{ ...TYPE.source, color: COLORS.ink }}>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function CaseCard({ scenarioCase, inputs, output }: { scenarioCase: ScenarioCase; inputs: InvestmentScenarioInputs; output: InvestmentScenarioOutput }) {
  return (
    <Card
      titleId={`case-${scenarioCase}-title`}
      title={<span className="inline-flex items-center gap-2.5"><CaseMark scenarioCase={scenarioCase} />{CASE_LABEL[scenarioCase]}</span>}
      isEmphasised={scenarioCase === "base"}
    >
      <p style={{ ...TYPE.fieldLabel, fontWeight: 500, color: COLORS.inkMuted }}>Net profit</p>
      <p className="mt-1" style={{ ...TYPE.figureLarge, color: TONE[signTone(output.netProfit)].fg }}>
        <ChangingFigure value={output.netProfit} format={formatSignedCurrency} />
      </p>
      <p className="mt-1 mb-3" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        When you sell, before tax. {formatPercent(output.roiPercent)} return on {output.cashAddedLater > 0 ? `all you put in, with the ${formatCurrency(output.cashAddedLater)} added along the way` : "the cash you put in"}.
      </p>
      <dl>
        <CaseFigure label="Money left each month" value={`${formatSignedCurrency(output.monthlyCashFlow)}/mo`} color={TONE[signTone(output.monthlyCashFlow)].fg} />
        <CaseFigure label="Yearly return on your cash" value={formatPercent(output.cashOnCashReturnPercent)} />
        <CaseFigure label="Cash you put in" value={formatCurrency(output.totalCashInvested)} />
        <CaseFigure label="Expected sale price" value={formatCurrency(output.projectedValueAtExit)} />
      </dl>
      <KeyAssumptions inputs={inputs} />
    </Card>
  );
}

function MoreFigures({ cases }: { cases: Record<ScenarioCase, InvestmentScenarioOutput> }) {
  const columns: DataTableColumn<MoreRow>[] = [
    { key: "figure", label: "When you sell", isRowHeader: true, cell: (row) => row.label },
    ...CASES.map((key) => ({ key, label: CASE_LABEL[key], isNumeric: true, color: COLORS.ink, cell: (row: MoreRow) => row.value(cases[key]) })),
  ];
  return (
    <Disclosure isOpenInPrint summary="Equity, sale proceeds and payback for each case">
      <DataTable caption="More figures for each case" columns={columns} rows={MORE_ROWS} rowKey={(row) => row.key} minWidth={MORE_TABLE_MIN_WIDTH_PX} />
      <p className="mt-3">
        Money left from the sale is the price after selling costs and the loan. The years to pay you back count only the first year&apos;s rent, not the sale.
      </p>
    </Disclosure>
  );
}

export default function ScenarioCases({ inputs, spreadControl }: { inputs: InvestmentScenarioInputs; spreadControl: CaseSpreadControl }) {
  const { spread } = spreadControl;
  const cases = useMemo(() => calculateScenarioCases(inputs, spread), [inputs, spread]);
  return (
    <section aria-labelledby="scenario-cases-title">
      <SectionHeader
        id="scenario-cases-title"
        title={`Three cases, sold after ${yearCount(inputs.holdingYears)}`}
        description="The expected case uses your own figures. The other two show a worse and a better result, with home prices, rent, upkeep and tax changed by the same amount."
        tag="Estimate"
        className="mb-4"
      />
      <div className="grid md:grid-cols-3 gap-4">
        {CASES.map((key) => <CaseCard key={key} scenarioCase={key} inputs={scenarioCaseInputs(inputs, key, spread)} output={cases[key]} />)}
      </div>
      <MoreFigures cases={cases} />
      <Disclosure isOpenInPrint summary={`${ADVANCED_TITLE}: how far apart the cases are`}><CaseSpreadFields {...spreadControl} /></Disclosure>
    </section>
  );
}
