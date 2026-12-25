"use client";

/**
 * components/dashboard/home/HomeStatement.tsx
 *
 * The home on show as a short statement, under its photo: the estimate in
 * the range its source gave, then the sum from value to what is the owner's
 * and the change since they bought. A missing figure is asked for in place.
 */

import { useRef, useState, type ReactNode } from "react";
import type { PropertyMarketData } from "../../../lib/api/client";
import { formatSignedPercent } from "../../../lib/chartScale";
import { valueLabel } from "../../../lib/dashboardHome";
import { homeStatement, positionInRange } from "../../../lib/homeStatement";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import AnimatedNumber from "../AnimatedNumber";
import { useConnectedProperty } from "../AssumptionsContext";
import Fold, { openFoldsAt } from "../Fold";
import { Collapse } from "../motion";
import { movementColor, type OpenRecord } from "../PropertyCards";
import { COLORS, TYPE } from "../theme";
import { TextAction, formatCurrency, formatEstimate, formatSignedCurrency } from "../ui";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import MortgageForm from "./MortgageForm";
import ValueRangeRuler from "./ValueRangeRuler";

const FORM_ID = "statement-mortgage";
const ADD_MORTGAGE_ID = "statement-add-mortgage";

/** Opens the mortgage form of the home on show, from anywhere on the page. */
export function openMortgageForm(): void {
  const button = document.getElementById(ADD_MORTGAGE_ID);
  if (!button) return;
  openFoldsAt(button);
  if (button.getAttribute("aria-expanded") === "false") button.click();
  button.scrollIntoView({ block: "center" });
}

function Line({ label, children, isTotal = false }: { label: string; children: ReactNode; isTotal?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3" style={{ borderTop: `1px solid ${isTotal ? COLORS.inkFaint : COLORS.hairline}` }}>
      <dt style={{ ...TYPE.body, fontWeight: isTotal ? 600 : 400, color: isTotal ? COLORS.ink : COLORS.inkMuted }}>{label}</dt>
      <dd className="text-right" style={{ ...(isTotal ? TYPE.stat : TYPE.body), ...TYPE.figure, fontWeight: 600, color: COLORS.ink }}>{children}</dd>
    </div>
  );
}

const Unknown = ({ children }: { children?: ReactNode }) => (
  <span className="inline-flex flex-wrap items-baseline justify-end gap-x-3" style={{ ...TYPE.body, color: COLORS.inkMuted }}>Not known{children && <span className="no-print">{children}</span>}</span>
);

interface HomeStatementProps {
  record: PropertyRecord;
  market: PropertyMarketData | null;
  onOpen: OpenRecord;
}

export default function HomeStatement({ record, market, onOpen }: HomeStatementProps) {
  const { accountStatus, refresh, setSaveProblem } = useWorkspace();
  const connected = useConnectedProperty();
  const [isAdding, setIsAdding] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasSaved, setHasSaved] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const figuresRef = useRef<HTMLDivElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const { value, owed, yours, paid, change } = homeStatement(record);
  if (value === null) return null;

  const isOwn = record.status === "own";
  const low = market?.current_avm_value_low ?? null;
  const high = market?.current_avm_value_high ?? null;
  const hasRange = !isOwn && positionInRange(low, record.value, high) !== null;
  const amount = (shown: number) => <AnimatedNumber value={shown} format={formatCurrency} />;
  const reload = async () => {
    if (connected.propertyId === record.id) connected.retryLoad();
    await refresh();
    // The control just used is about to go, or has gone, and the reader's place with it. Elsewhere on the page they are left alone.
    const focused = document.activeElement;
    if (focused === null || focused === document.body || figuresRef.current?.contains(focused)) titleRef.current?.focus({ preventScroll: true });
  };
  const saved = async () => {
    await reload();
    setHasSaved(true);
    setIsAdding(false);
  };
  const lateFailure = (message: string | null) => setSaveProblem(message === null ? null : `The mortgage for ${record.title} was not saved. ${message}`);
  const cancel = () => {
    addRef.current?.focus({ preventScroll: true });
    setIsAdding(false);
  };

  return (
    <Fold title="Value, mortgage and what you paid" detail={`How ${formatCurrency(value)} becomes what is yours today`} isOpen={owed === null || isAdding || hasSaved} className="ws-statement ws-home-part">
      <section aria-labelledby="statement-title" className="ws-panel p-4 md:p-5 grid lg:grid-cols-2 gap-x-12 gap-y-6">
        <div>
          <h3 ref={titleRef} tabIndex={-1} id="statement-title" style={{ ...TYPE.subTitle, color: COLORS.ink }}>What {record.title} is worth to you</h3>
          <p className="mt-4" style={{ ...TYPE.heroFigure, color: COLORS.ink }}>{isOwn ? formatCurrency(value) : formatEstimate(value)}</p>
          <p className="mt-1" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{valueLabel(record)}</p>
          {hasRange && low !== null && high !== null && <ValueRangeRuler low={low} value={value} high={high} />}
          <p className="mt-4 max-w-md" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
            {isOwn ? `This is the price you entered.${accountStatus === "notSwitchedOn" ? "" : " Add the home by address to compare it with a computer estimate."}` : `A computer estimate, not an appraisal.${hasRange ? " The low and high come from the same source." : ""}`}
          </p>
        </div>
        <div ref={figuresRef}>
          <dl>
            <Line label={isOwn ? "Price you entered" : "Estimated value"}>{amount(value)}</Line>
            <Line label="Less what you owe">
              {owed !== null ? amount(owed) : (
                <Unknown>
                  {isOwn
                    ? <TextAction onClick={() => onOpen(record, "financial")}>Add your figures</TextAction>
                    : !hasSaved && <button ref={addRef} id={ADD_MORTGAGE_ID} type="button" disabled={isSaving} aria-expanded={isAdding} aria-controls={isAdding ? FORM_ID : undefined} onClick={() => setIsAdding(!isAdding)} className="ws-link" style={{ color: COLORS.ink }}>Add your mortgage</button>}
                </Unknown>
              )}
            </Line>
          </dl>
          {!isOwn && <Collapse id={FORM_ID} isOpen={isAdding && owed === null} className="no-print"><MortgageForm propertyId={record.id} onSaved={saved} onSavingChange={setIsSaving} onLateFailure={lateFailure} onCancel={cancel} /></Collapse>}
          <p role="status" className="no-print" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
            {hasSaved && <span className="block pb-3">{owed !== null ? "Your mortgage is saved." : <>Your mortgage is saved. The new figures have not loaded yet. <TextAction onClick={() => void reload()}>Load them again</TextAction></>}</span>}
          </p>
          <dl>
            <Line label="Yours today" isTotal>{yours === null ? <Unknown /> : amount(yours)}</Line>
            <Line label="What you paid">{paid !== null ? amount(paid) : <Unknown><TextAction onClick={() => onOpen(record, "properties")}>Add what you paid</TextAction></Unknown>}</Line>
            {change && (
              <Line label="Change since you bought">
                <span style={{ color: movementColor(change.amount) }}>{change.amount === 0 ? "No change" : `${formatSignedCurrency(change.amount)} (${formatSignedPercent(change.percent)})`}</span>
              </Line>
            )}
          </dl>
          {change && <p className="mt-2" style={{ ...TYPE.body, lineHeight: 1.4, color: COLORS.inkMuted }}>Compares {isOwn ? "the price you entered" : "today\u2019s estimate"} with the price you paid. Improvements, selling costs and inflation are not included.</p>}
        </div>
      </section>
    </Fold>
  );
}
