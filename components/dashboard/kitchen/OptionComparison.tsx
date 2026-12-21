"use client";

/**
 * components/dashboard/kitchen/OptionComparison.tsx
 *
 * What the whole kitchen costs with each cabinet, countertop, floor or
 * finish quality, so a choice can be made on cost and used from the table.
 * Cost only: no source rates how long a material lasts. The arithmetic is in
 * lib/kitchenRenovation/compareOptions.ts.
 */

import { useEffect, useRef, useState } from "react";
import { compareOptions, withOption, type CompareField, type OptionCost } from "../../../lib/kitchenRenovation/compareOptions";
import type { EstimateAdjustments, KitchenConfig, KitchenMeasurements, LineOverride } from "../../../lib/kitchenRenovation/estimate";
import { RETRIEVED_ON, type PriceId } from "../../../lib/kitchenRenovation/pricing";
import { formatAsOf } from "../../../lib/sourceMeta";
import { COLORS, TYPE } from "../theme";
import { DataTable, PrimaryButton, SectionHeader, SourceNote, TextAction, formatCurrency, formatSignedCurrency, type DataTableColumn } from "../ui";
import { CABINET_CHOICES, FLOORING_CHOICES, QUALITY_CHOICES, WORKTOP_CHOICES } from "./KitchenInputs";
import { ChoiceGroup, type Choice } from "./controls";

/**
 * A button that puts something to use. Once it is in use there is nothing
 * left to press, so words replace the button and take the keyboard's place.
 */
export function UseAction({ isInUse, inUseLabel, label, about, onUse, isPrimary = false }: {
  isInUse: boolean;
  inUseLabel: string;
  label: string;
  /** Which one, for screen readers: "Quartz". */
  about?: string;
  onUse: () => void;
  isPrimary?: boolean;
}) {
  const wasPressed = useRef(false);
  const words = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (isInUse && wasPressed.current) words.current?.focus();
    wasPressed.current = false;
  }, [isInUse]);
  if (isInUse) return <span ref={words} tabIndex={-1} style={{ ...TYPE.caption, color: COLORS.moss }}>{inUseLabel}</span>;
  const press = () => {
    wasPressed.current = true;
    onUse();
  };
  const content = <>{label}{about && <span className="sr-only"> {about}</span>}</>;
  return isPrimary ? <PrimaryButton size="sm" onClick={press}>{content}</PrimaryButton> : <TextAction onClick={press}>{content}</TextAction>;
}

const FIELD_CHOICES: readonly Choice<CompareField>[] = [
  { value: "cabinets", label: "Cabinets" }, { value: "worktop", label: "Countertops" }, { value: "flooring", label: "Flooring" }, { value: "quality", label: "Finish quality" },
];
const OPTION_LABELS: Record<CompareField, readonly Choice<string>[]> = {
  cabinets: CABINET_CHOICES, worktop: WORKTOP_CHOICES, flooring: FLOORING_CHOICES, quality: QUALITY_CHOICES,
};
const labelOf = (field: CompareField, value: string) => OPTION_LABELS[field].find((choice) => choice.value === value)?.label ?? value;

function differenceText({ isCurrent, differenceFromCurrent }: OptionCost): string {
  if (differenceFromCurrent === null) return "—";
  if (isCurrent) return "Your choice";
  return differenceFromCurrent === 0 ? "Same cost" : formatSignedCurrency(differenceFromCurrent);
}

interface OptionComparisonProps {
  config: KitchenConfig;
  onConfig: (next: KitchenConfig) => void;
  measurements: KitchenMeasurements;
  adjustments: EstimateAdjustments;
  overrides: Partial<Record<PriceId, LineOverride>>;
}

export default function OptionComparison({ config, onConfig, measurements, adjustments, overrides }: OptionComparisonProps) {
  const [field, setField] = useState<CompareField>("cabinets");
  const [message, setMessage] = useState("");
  const rows = compareOptions(field, config, measurements, adjustments, overrides);
  const leftOut = Array.from(new Set(rows.filter((row) => row.expected !== null || row.isCurrent).flatMap((row) => row.missing)));
  const fieldLabel = FIELD_CHOICES.find((choice) => choice.value === field)?.label ?? "";

  const columns: DataTableColumn<OptionCost>[] = [
    {
      key: "option", label: "Option", isRowHeader: true, minWidth: 150,
      cell: (row) => (
        <span>
          {labelOf(field, row.value)}
          {row.usesOwnPrice && <span className="block" style={{ ...TYPE.caption, color: COLORS.accent }}>Uses your own price</span>}
        </span>
      ),
    },
    {
      key: "expected", label: "Whole kitchen, expected", isNumeric: true, color: COLORS.ink,
      cell: (row) => (row.expected === null ? <span style={{ color: COLORS.ochre }}>Needs a measurement</span> : formatCurrency(row.expected)),
    },
    { key: "range", label: "Low to high", isNumeric: true, cell: (row) => (row.low === null || row.high === null ? "—" : `${formatCurrency(row.low)}–${formatCurrency(row.high)}`) },
    { key: "difference", label: "Against your choice", isNumeric: true, cell: differenceText },
    {
      key: "use", label: "Choose",
      cell: (row) => (
        <span className="no-print">
          <UseAction
            isInUse={row.isCurrent} inUseLabel="In use" label="Use" about={labelOf(field, row.value)}
            onUse={() => {
              onConfig(withOption(config, field, row.value));
              setMessage(`${fieldLabel}: ${labelOf(field, row.value)} is now your choice. The estimate below has changed.`);
            }}
          />
        </span>
      ),
    },
  ];

  return (
    <section aria-label="Compare options by cost" className="mt-10">
      <SectionHeader level="sub" title="Compare options by cost" description="The expected cost of the whole kitchen with each option, everything else as you have it now." className="mb-4" />
      <div className="mb-4 no-print">
        <ChoiceGroup label="What to compare" value={field} choices={FIELD_CHOICES} onChange={(next) => { setField(next); setMessage(""); }} />
      </div>
      <div key={field} className="ws-fade">
        <DataTable caption={`${fieldLabel} compared by cost`} columns={columns} rows={rows} rowKey={(row) => row.value} mobile="stack" isRowEmphasised={(row) => row.isCurrent} />
      </div>
      <p role="status" className="mt-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{message}</p>
      {leftOut.length > 0 && (
        <div className="mt-2">
          <p style={{ ...TYPE.caption, color: COLORS.ochre }}>Not in these totals until it is measured:</p>
          <ul className="list-disc pl-5" style={{ ...TYPE.caption, color: COLORS.ochre }}>{leftOut.map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
      )}
      <div className="mt-2">
        <SourceNote>
          Provisional US national prices, read {formatAsOf(RETRIEVED_ON)}, with your own prices where you entered them. This compares cost only, not how long a material lasts or how it looks.
          {field === "flooring" && " Ceramic and porcelain tile share one published price range, so they cost the same here."}
        </SourceNote>
      </div>
    </section>
  );
}
