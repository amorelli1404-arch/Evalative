"use client";

/** The home's four key figures in one row, right under its name. A known one opens the view behind it; a missing one says what it needs. */

import type { ReactNode } from "react";
import { basisNote } from "../../../../lib/dashboardHome";
import type { PropertyRecord } from "../../../../lib/propertyRecords";
import AnimatedNumber from "../../AnimatedNumber";
import { useConnectedProperty } from "../../AssumptionsContext";
import { FitFigure, SecondaryButton } from "../../cards";
import FigureMark from "../../FigureMark";
import type { OpenRecord } from "../../PropertyCards";
import { COLORS, TYPE } from "../../theme";
import { Icon } from "../../workspace/icons";
import { openMortgageForm } from "../HomeStatement";
import { keyFigures, type KeyFigure } from "./keyFigures";

function FigureText({ figure, isMarkedAbove, children }: { figure: KeyFigure; isMarkedAbove: boolean; children?: ReactNode }) {
  const isKnown = figure.value !== null;
  return (
    <>
      <span className="flex items-center justify-between gap-3" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{figure.label}{children}</span>
      <span className="mt-1 block">
        <span className="block max-md:!text-[1.375rem]" style={{ ...TYPE.heroFigure, color: isKnown ? figure.color ?? COLORS.ink : COLORS.inkMuted }}>
          {figure.value === null ? "Not known" : <FitFigure className="inline-block" text={figure.format(figure.value)}><AnimatedNumber value={figure.value} format={figure.format} /></FitFigure>}
          {isKnown && figure.unit && <span style={{ ...TYPE.body, letterSpacing: 0, fontWeight: 500, whiteSpace: "nowrap" }}> {figure.unit}</span>}
        </span>
        <span className="mt-1 block md:mt-2" style={{ ...TYPE.body, color: COLORS.ink }}>{figure.meaning}</span>
        {isKnown && (
          <span className={`mt-1 ${isMarkedAbove ? "hidden md:block" : "block"}`} style={{ ...TYPE.body, color: COLORS.inkMuted }}>
            <span className="inline-flex align-bottom"><FigureMark kind={figure.kind} />{figure.source && ","}</span> {figure.source}
          </span>
        )}
      </span>
      {figure.change && <span className="mt-1 block" style={{ ...TYPE.body, color: figure.change.color }}>{figure.change.text}</span>}
    </>
  );
}

function Figure({ figure, isMarkedAbove }: { figure: KeyFigure; isMarkedAbove: boolean }) {
  if (figure.add) {
    return (
      <div className="py-3">
        <FigureText figure={figure} isMarkedAbove={isMarkedAbove} />
        <SecondaryButton size="md" onClick={figure.add.onAdd} className="no-print mt-3">{figure.add.label}<span className="sr-only"> to see {figure.label.toLowerCase()}</span></SecondaryButton>
      </div>
    );
  }
  return (
    <button type="button" onClick={figure.onOpen} className="ws-card flex h-full w-full flex-col justify-start py-2.5 text-left md:py-3">
      <FigureText figure={figure} isMarkedAbove={isMarkedAbove}><span aria-hidden="true" className="ws-card-arrow no-print shrink-0"><Icon name="chevron" size={16} /></span></FigureText>
      <span className="sr-only">. {figure.opens}</span>
    </button>
  );
}

/** The row itself, for a home of the reader's or the sample. */
export function FactsPanel({ figures, basis }: { figures: readonly KeyFigure[]; basis: string | null }) {
  // On a phone one tag beside the heading stands for all four.
  const isAllSample = figures.every(({ value, kind, source }) => value !== null && kind === "sample" && !source);
  return (
    <section aria-labelledby="facts-title" className="ws-glass ws-stage-card ws-stage-facts ws-in-side ws-home-part" style={{ animationDelay: "var(--ws-step)" }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 id="facts-title" style={{ ...TYPE.subTitle, color: COLORS.ink }}>Key figures</h3>
        {isAllSample && <span className="md:hidden" style={TYPE.body}><FigureMark kind="sample" /></span>}
      </div>
      <ul className="mt-2 grid grid-flow-row-dense grid-cols-2 gap-x-4 md:gap-x-6 xl:grid-cols-4">
        {figures.map((figure) => <li key={figure.key} className={`min-w-0 ${figure.add ? "col-span-2 md:col-span-1" : ""}`} style={{ containerType: "inline-size", borderTop: `1px solid ${COLORS.hairline}` }}><Figure figure={figure} isMarkedAbove={isAllSample} /></li>)}
      </ul>
      {basis && <p className="mt-1" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{basis}</p>}
    </section>
  );
}

export default function HomeFacts({ record, onOpen }: { record: PropertyRecord; onOpen: OpenRecord }) {
  const { propertyId, rentEstimate } = useConnectedProperty();
  // The date belongs to the figure on show, not to a newer estimate that has not reached the list yet.
  const isSameRent = propertyId === record.id && rentEstimate !== null && record.monthlyRent !== null && rentEstimate.value === Math.round(record.monthlyRent);
  const figures = keyFigures(record, isSameRent ? rentEstimate.asOf : null, { onOpen, onAddMortgage: openMortgageForm });
  return <FactsPanel figures={figures} basis={basisNote(record)} />;
}
