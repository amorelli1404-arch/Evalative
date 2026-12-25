"use client";

/**
 * components/dashboard/decisions/useDecisions.ts
 *
 * The four decisions of the home that is open, from one shared set of
 * assumptions (lib/decisions.ts). The first page and the decisions view both
 * read them here, so they always give the same answer.
 *
 * Renovation and refinance need figures the shared assumptions do not hold;
 * those start from the shared home, loan and published project costs, and
 * only what the user actually changes is kept, so they keep following the
 * shared figures everywhere else.
 */

import { useMemo } from "react";
import { refinanceInsight, renovateVsSellInsight, rentVsBuyInsight, sellVsRentInsight, type DecisionInsight } from "../../../lib/decisionInsight";
import { refinanceKeyFigures, renovationKeyFigures, rentVsBuyKeyFigures, sellVsRentKeyFigures, type KeyFigure, type KindOfOrigin } from "../../../lib/decisionKeyFigures";
import {
  decideRefinance,
  decideRenovateVsSell,
  decideRentVsBuy,
  decideSellVsRent,
  refinanceInputsFrom,
  refinanceInputsWith,
  renovateVsSellInputsFrom,
  type DecisionId,
  type DecisionReport,
  type RefinanceInputs,
  type RenovateVsSellInputs,
} from "../../../lib/decisions";
import { refinanceFigureKind, renovationFigureKind, startingKind } from "../../../lib/ownFigures";
import { NATIONAL_ROI_BY_PROJECT } from "../../../lib/premiumTypes";
import { useAssumptions } from "../AssumptionsContext";
import { useInputProvenance } from "../Lever";
import { useIsSampleHome } from "../workspace/useOpenProperty";
import { useDecisionEdits } from "./DecisionEditsProvider";

const DEFAULT_MONTHS_OF_WORK = 3;

export interface Decision {
  report: DecisionReport;
  insight: DecisionInsight | null;
  /** The ones it rests on, the period first. */
  keyFigures: readonly KeyFigure[];
}

export interface Decisions {
  byId: Record<DecisionId, Decision>;
  /** What the renovation and the refinance were worked out from, for their forms. */
  renovation: RenovateVsSellInputs;
  refinance: RefinanceInputs;
}

/** An insight explains an answer, so there is none until there is one. */
const withInsight = <Inputs,>(report: DecisionReport, insightOf: (inputs: Inputs) => DecisionInsight, inputs: Inputs): Pick<Decision, "report" | "insight"> => ({
  report,
  insight: report.status === "ok" ? insightOf(inputs) : null,
});

export default function useDecisions(): Decisions {
  const { assumptions, financing } = useAssumptions();
  const provenance = useInputProvenance();
  const isSampleHome = useIsSampleHome();
  const { projectType, renovation: renovationEdits, refinance: refinanceEdits } = useDecisionEdits().edits;

  const renovation = useMemo(
    () => ({ ...renovateVsSellInputsFrom(assumptions, projectType, DEFAULT_MONTHS_OF_WORK), ...renovationEdits }),
    [assumptions, projectType, renovationEdits],
  );
  const refinance = useMemo(() => refinanceInputsWith(refinanceInputsFrom(assumptions), refinanceEdits), [assumptions, refinanceEdits]);

  const rentVsBuy = useMemo(() => withInsight(decideRentVsBuy(assumptions), rentVsBuyInsight, assumptions), [assumptions]);
  const sellVsRent = useMemo(() => withInsight(decideSellVsRent(assumptions), sellVsRentInsight, assumptions), [assumptions]);
  const renovateVsSell = useMemo(() => withInsight(decideRenovateVsSell(renovation), renovateVsSellInsight, renovation), [renovation]);
  const refinanced = useMemo(() => withInsight(decideRefinance(refinance), refinanceInsight, refinance), [refinance]);

  const monthly = { mortgagePayment: financing.monthlyMortgagePayment, ownCost: financing.totalMonthlyCost };
  const kindOf: KindOfOrigin = (origin) => startingKind(origin, provenance, isSampleHome);
  return {
    renovation,
    refinance,
    byId: {
      rent_vs_buy: { ...rentVsBuy, keyFigures: rentVsBuyKeyFigures(assumptions, monthly, kindOf) },
      sell_vs_rent: { ...sellVsRent, keyFigures: sellVsRentKeyFigures(assumptions, monthly, kindOf) },
      renovate_vs_sell: {
        ...renovateVsSell,
        keyFigures: renovationKeyFigures(renovation, NATIONAL_ROI_BY_PROJECT[projectType].label, kindOf({ copyOf: "homeValue" }), (field) => renovationFigureKind(field, renovationEdits, provenance, isSampleHome)),
      },
      refinance: { ...refinanced, keyFigures: refinanceKeyFigures(refinance, (field) => refinanceFigureKind(field, refinanceEdits, provenance, isSampleHome)) },
    },
  };
}
