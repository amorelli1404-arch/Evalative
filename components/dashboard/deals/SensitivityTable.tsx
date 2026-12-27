"use client";

/**
 * components/dashboard/deals/SensitivityTable.tsx
 *
 * The same figures with a different price, rent or mortgage rate, one at a
 * time. Every row is worked out in full by lib/dealAnalysis.ts.
 */

import { useMemo, useState } from "react";
import { formatSignedPercent } from "../../../lib/chartScale";
import { NOTHING_TO_VARY, NO_CASH_NOTE, SENSITIVITY, SENSITIVITY_KEYS, sensitivityRows, stepLabel, type SensitivityKey, type SensitivityRow } from "../../../lib/dealAnalysis";
import { useAssumptions } from "../AssumptionsContext";
import { Card, TONE, signTone } from "../cards";
import SlidingTabs from "../SlidingTabs";
import { COLORS, TYPE } from "../theme";
import { DataTable, formatCurrency, formatSignedCurrency, type DataTableColumn } from "../ui";

const TABS = SENSITIVITY_KEYS.map((key) => ({ key, label: key === "rate" ? "Rate" : SENSITIVITY[key].label }));
const percentText = (value: number | null): string => (value === null ? "Not available" : formatSignedPercent(value));
const toned = (value: number | null, text: string) => <span style={{ color: TONE[signTone(value ?? 0)].fg }}>{text}</span>;

const columnsFor = (key: SensitivityKey): DataTableColumn<SensitivityRow>[] => [
  { key: "step", label: "Change", isRowHeader: true, cell: ({ step }) => stepLabel(key, step) },
  { key: "value", label: SENSITIVITY[key].label, isNumeric: true, color: COLORS.ink, cell: ({ value }) => (key === "rate" ? `${value.toFixed(2)}%` : formatCurrency(value)) },
  { key: "noi", label: "Net operating income", isNumeric: true, cell: ({ figures }) => (figures.noiAnnual < 0 ? formatSignedCurrency(figures.noiAnnual) : formatCurrency(figures.noiAnnual)) },
  { key: "cap", label: "Cap rate", isNumeric: true, cell: ({ figures }) => percentText(figures.capRatePercent).replace(/^\+/, "") },
  { key: "flow", label: "Cash flow a month", isNumeric: true, cell: ({ figures }) => toned(figures.monthlyCashFlow, formatSignedCurrency(figures.monthlyCashFlow)) },
  { key: "coc", label: "Cash-on-cash", isNumeric: true, cell: ({ figures }) => toned(figures.annualCashFlow, percentText(figures.cashOnCashPercent)) },
  { key: "total", label: "Total return", isNumeric: true, cell: ({ figures }) => toned(figures.totalReturnPercent, percentText(figures.totalReturnPercent)) },
];

export default function SensitivityTable() {
  const { assumptions } = useAssumptions();
  const [key, setKey] = useState<SensitivityKey>("price");
  const rows = useMemo(() => sensitivityRows(assumptions, key), [assumptions, key]);
  return (
    <Card title="If the price, rent or rate is different" titleId="sensitivity-title" description="One figure changes and the others stay as they are." tag="Estimate">
      <div className="flex flex-col gap-4">
        <SlidingTabs label="Which figure changes" options={TABS} active={key} onChange={setKey} className="w-full max-w-md" />
        {rows.length === 0 ? <p style={{ ...TYPE.body, color: COLORS.ink }}>{NOTHING_TO_VARY[key]}</p> : <DataTable caption={`Results at a different ${SENSITIVITY[key].label.toLowerCase()}`} mobile="stack" columns={columnsFor(key)} rows={rows} rowKey={(row) => String(row.step)} isRowEmphasised={(row) => row.step === 0} />}
        {rows.length > 0 && <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>{SENSITIVITY[key].note}{rows[0].figures.totalReturnPercent === null && ` ${NO_CASH_NOTE}`}</p>}
      </div>
    </Card>
  );
}
