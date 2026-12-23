"use client";

/**
 * components/dashboard/RunEvaluation.tsx
 *
 * The real evaluation workflow: pick a question, review the inputs the
 * backend will actually use, submit to the real roi_engine.py-backed
 * endpoint, and show exactly what it returns. Nothing here is computed
 * client-side -- every verdict, number and card line comes straight from
 * POST /properties/{id}/evaluations (routes/evaluations.py), which also
 * writes the Decision Journal row this evaluation becomes. If that call
 * fails or the property isn't synced yet, this shows the real error
 * instead of a fabricated result.
 */

import { useEffect, useRef, useState } from "react";
import { useAccountService } from "../../lib/api/accountService";
import { describeRequestError, runEvaluation, updateMortgageInfo, type EvaluationResponse } from "../../lib/api/client";
import type { ScenarioType } from "../../lib/types";
import { useAssumptions } from "./AssumptionsContext";
import { QUESTIONS, QuestionFields, QuestionPicker, type EvaluationInputs } from "./EvaluationFields";
import EvaluationResult from "./EvaluationResult";
import type { PanelProps } from "./PremiumDashboard";
import { Card, Notice } from "./cards";
import { EmptyState, LoadingState } from "./states";
import { COLORS, SPACE, TYPE } from "./theme";
import { PrimaryButton, SectionHeader } from "./ui";
import { useWorkspace } from "./workspace/WorkspaceProvider";

const TITLE = { level: "view", eyebrow: "Real-data evaluation", title: "Put one question to your property's own data", className: "max-w-3xl" } as const;
const FIRST_CATEGORY = "minor_kitchen_remodel";

type RunInput = Parameters<typeof runEvaluation>[2];

/** The request for the chosen question, from the inputs on screen. */
function requestFor(question: ScenarioType, inputs: EvaluationInputs): RunInput {
  if (question === "renovation_roi") {
    return { scenario_type: "renovation_roi", renovation_category: inputs.renovationCategory, renovation_budget_override: inputs.renovationBudget ?? undefined };
  }
  if (question === "refinance") return { scenario_type: "refinance" };
  return { scenario_type: question, assumed_monthly_rent_override: inputs.monthlyRent, holding_period_years_override: Math.max(1, Math.round(inputs.holdingYears)) };
}

/** The form's state, and one run of it at a time. */
function useEvaluation() {
  const { getToken } = useAccountService();
  const { assumptions, connectedProperty } = useAssumptions();
  const [question, setQuestion] = useState<ScenarioType>("renovation_roi");
  // The saved mortgage loads after the form does, so only what was edited is kept.
  const [edits, setEdits] = useState<Partial<EvaluationInputs>>(() => ({ monthlyRent: assumptions.monthlyRent, holdingYears: assumptions.holdingYears }));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<EvaluationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Counts runs and edits: an answer that comes back for an older count is for figures no longer in the form.
  const attemptRef = useRef(0);

  const saved = {
    mortgageBalance: connectedProperty.property?.estimated_mortgage_balance ?? 0,
    mortgageRate: connectedProperty.property?.estimated_mortgage_rate ?? 0,
  };
  const inputs: EvaluationInputs = { renovationCategory: FIRST_CATEGORY, renovationBudget: null, monthlyRent: assumptions.monthlyRent, holdingYears: assumptions.holdingYears, ...saved, ...edits };

  /** A result belongs to the inputs it was run with, so changing one takes it off the screen. */
  const clearResult = () => {
    attemptRef.current += 1;
    setIsSubmitting(false);
    setResult(null);
    setError(null);
  };

  const run = async (propertyId: string) => {
    const { mortgageBalance, mortgageRate } = inputs;
    if (question === "refinance" && (mortgageBalance > 0) !== (mortgageRate > 0)) {
      setError("Enter both the mortgage balance and its rate.");
      return;
    }
    attemptRef.current += 1;
    const attempt = attemptRef.current;
    const isCurrent = () => attemptRef.current === attempt;
    setIsSubmitting(true);
    setError(null);
    try {
      const isMortgageEdited = mortgageBalance !== saved.mortgageBalance || mortgageRate !== saved.mortgageRate;
      if (question === "refinance" && isMortgageEdited) {
        await updateMortgageInfo(getToken, propertyId, { estimated_mortgage_balance: mortgageBalance, estimated_mortgage_rate: mortgageRate });
        connectedProperty.retryLoad();
      }
      const answer = await runEvaluation(getToken, propertyId, requestFor(question, inputs));
      if (isCurrent()) setResult(answer);
    } catch (err) {
      if (!isCurrent()) return;
      setError(describeRequestError(err));
      setResult(null);
    } finally {
      if (isCurrent()) setIsSubmitting(false);
    }
  };

  return {
    question, inputs, isSubmitting, result, error, run,
    choose: (next: ScenarioType) => { clearResult(); setQuestion(next); },
    edit: (change: Partial<EvaluationInputs>) => { clearResult(); setEdits((current) => ({ ...current, ...change })); },
  };
}

/** Without a synced property there is nothing real to evaluate, so the page says what it could answer. */
function NotReady({ isSyncing, onNavigate }: { isSyncing: boolean } & Pick<PanelProps, "onNavigate">) {
  const { canConnect } = useWorkspace();
  const canAct = canConnect || isSyncing;
  return (
    <div className={SPACE.view}>
      <SectionHeader {...TITLE} description="Evaluations use a connected property's synced data, never sample numbers." />
      <EmptyState
        title={isSyncing ? "This property has not finished syncing" : canConnect ? "Connect a property to run one" : "This page isn't part of the sample"}
        action={canAct && <PrimaryButton onClick={() => onNavigate("properties")}>{isSyncing ? "See sync status" : "Connect a property"}</PrimaryButton>}
      >
        {isSyncing
          ? "Evaluations open once its data has arrived."
          : canConnect ? "Once it is connected and synced, it can answer any of these." : "It needs a home with its own live data. To work with numbers you type in, use Investment, Renovation and Scenarios."}
      </EmptyState>
      <div className="grid gap-4 sm:grid-cols-2">
        {QUESTIONS.map((question) => <Card key={question.value} title={question.label} description={question.description} />)}
      </div>
    </div>
  );
}

function ResultColumn({ result, isSubmitting, onNavigate }: { result: EvaluationResponse | null; isSubmitting: boolean } & Pick<PanelProps, "onNavigate">) {
  const resultRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (result) resultRef.current?.focus();
  }, [result]);
  return (
    <div className="lg:col-span-5 min-w-0 ws-results">
      <h3 id="evaluation-result-title" className="mb-3" style={{ ...TYPE.subTitle, color: COLORS.ink }}>Result</h3>
      {isSubmitting && <LoadingState label="Calculating" />}
      {!isSubmitting && !result && <EmptyState title="No result yet">Run the evaluation and its answer appears here. Changing an input clears it, so a result always matches the figures in the form.</EmptyState>}
      {!isSubmitting && result && (
        <div ref={resultRef} tabIndex={-1} role="region" aria-labelledby="evaluation-result-title" style={{ outline: "none" }}>
          <EvaluationResult result={result} onOpenReports={() => onNavigate("export")} />
        </div>
      )}
    </div>
  );
}

function EvaluationForm({ propertyId, onNavigate }: { propertyId: string } & Pick<PanelProps, "onNavigate">) {
  const { question, inputs, isSubmitting, result, error, run, choose, edit } = useEvaluation();
  return (
    <div className={SPACE.view}>
      <SectionHeader {...TITLE} description="Runs on your connected property's synced data. Every result is saved to your Decision Journal." />
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void run(propertyId);
          }}
          className="ws-panel lg:col-span-7 min-w-0 p-4 md:p-6 flex flex-col gap-6"
        >
          <div>
            <h3 id="evaluation-question-title" className="mb-3" style={{ ...TYPE.subTitle, color: COLORS.ink }}>What do you want to know?</h3>
            <QuestionPicker labelId="evaluation-question-title" active={question} onChange={choose} />
          </div>
          <QuestionFields question={question} inputs={inputs} onEdit={edit} />
          {error && <Notice tone="negative" role="alert" title="The evaluation did not run">{error}</Notice>}
          <div><PrimaryButton type="submit" isBusy={isSubmitting}>{isSubmitting ? "Calculating…" : "Run real evaluation"}</PrimaryButton></div>
        </form>
        <ResultColumn result={result} isSubmitting={isSubmitting} onNavigate={onNavigate} />
      </div>
    </div>
  );
}

/** Keyed on the home, so one home's figures and answer never carry over to another, on screen or in its saved mortgage. */
export default function RunEvaluation({ onNavigate }: PanelProps) {
  const { connectedProperty: { propertyId, property } } = useAssumptions();
  if (!propertyId || property?.data_sync_status !== "synced") return <NotReady isSyncing={propertyId !== null} onNavigate={onNavigate} />;
  return <EvaluationForm key={propertyId} propertyId={propertyId} onNavigate={onNavigate} />;
}
