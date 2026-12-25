"use client";

/** The home's four key figures in one row, right under its name. A known one opens the view behind it; a missing one says what it needs. */

import type { ReactNode } from "react";
import { basisNote } from "../../../../lib/dashboardHome";
import type { PropertyRecord } from "../../../../lib/propertyRecords";
import AnimatedNumber from "../../AnimatedNumber";
import { useConnectedProperty } from "../../AssumptionsContext";
import { SecondaryButton } from "../../cards";
import FigureMark from "../../FigureMark";
import type { OpenRecord } from "../../PropertyCards";
import { COLORS, TYPE } from "../../theme";
import { Icon } from "../../workspace/icons";
import { openMortgageForm } from "../HomeStatement";
import { keyFigures, type KeyFigure } from "./keyFigures";

function FigureText({ figure, children }: { figure: KeyFigure; children?: ReactNode }) {
  const isKnown = figure.value !== null;
  return (
    <>
      <span className="flex items-center justify-between gap-3" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{figure.label}{children}</span>
      <span className="mt-1 block whitespace-nowrap" style={{ ...TYPE.heroFigure, color: isKnown ? figure.color ?? COLORS.ink : COLORS.inkMuted }}>
        {figure.value === null ? "Not known" : <AnimatedNumber value={figure.value} format={figure.format} />}
      </span>
      <span className="mt-2 block" style={{ ...TYPE.body, color: COLORS.ink }}>{figure.meaning}</span>
      {isKnown && (
        <span className="mt-1 block" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
          <span className="inline-flex align-bottom"><FigureMark kind={figure.kind} />,</span> {figure.source}
        </span>
      )}
      {figure.change && <span className="mt-1 block" style={{ ...TYPE.body, color: figure.change.color }}>{figure.change.text}</span>}
    </>
  );
}

function Figure({ figure }: { figure: KeyFigure }) {
  if (figure.add) {
    return (
      <div className="py-3">
        <FigureText figure={figure} />
        <SecondaryButton size="md" onClick={figure.add.onAdd} className="no-print mt-3">{figure.add.label}<span className="sr-only"> to see {figure.label.toLowerCase()}</span></SecondaryButton>
      </div>
    );
  }
  return (
    <button type="button" onClick={figure.onOpen} className="ws-card flex h-full w-full flex-col justify-start py-3 text-left">
      <FigureText figure={figure}><span aria-hidden="true" className="ws-card-arrow no-print shrink-0"><Icon name="chevron" size={16} /></span></FigureText>
      <span className="sr-only">. {figure.opens}</span>
    </button>
  );
}

export default function HomeFacts({ record, onOpen }: { record: PropertyRecord; onOpen: OpenRecord }) {
  const { propertyId, rentEstimate } = useConnectedProperty();
  const basis = basisNote(record);
  // The date belongs to the figure on show, not to a newer estimate that has not reached the list yet.
  const isSameRent = propertyId === record.id && rentEstimate !== null && record.monthlyRent !== null && rentEstimate.value === Math.round(record.monthlyRent);
  const figures = keyFigures(record, isSameRent ? rentEstimate.asOf : null, { onOpen, onAddMortgage: openMortgageForm });
  return (
    <section aria-labelledby="facts-title" className="ws-glass ws-stage-card ws-stage-facts ws-in-side ws-home-part" style={{ animationDelay: "var(--ws-step)" }}>
      <h3 id="facts-title" style={{ ...TYPE.subTitle, color: COLORS.ink }}>Key figures</h3>
      <ul className="mt-2 grid gap-x-6 md:grid-cols-2 xl:grid-cols-4">
        {figures.map((figure) => <li key={figure.key} className="min-w-0" style={{ borderTop: `1px solid ${COLORS.hairline}` }}><Figure figure={figure} /></li>)}
      </ul>
      {basis && <p className="mt-1" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{basis}</p>}
    </section>
  );
}
