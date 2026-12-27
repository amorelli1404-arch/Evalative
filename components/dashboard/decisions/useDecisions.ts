"use client";

/**
 * components/dashboard/decisions/useDecisions.ts
 *
 * A seller's two decisions about the property that is open, from one shared set of
 * assumptions (lib/decisions.ts), said about the client (lib/clientWording.ts).
 * Every page reads them here, so they always give the same answer.
 *
 * The renovation needs figures the shared assumptions do not hold; those
 * start from the shared property, loan and published project costs, and
 * only what the user actually changes is kept, so they keep following the
 * shared figures everywhere else.
 */

import { useMemo } from "react";
import { clientInsight, clientReport } from "../../../lib/clientWording";
import { renovateVsSellInsight, sellVsRentInsight, type DecisionInsight } from "../../../lib/decisionInsight";
import { renovationKeyFigures, sellVsRentKeyFigures, type KeyFigure, type KindOfOrigin } from "../../../lib/decisionKeyFigures";
import {
  decideRenovateVsSell,
  decideSellVsRent,
  renovateVsSellInputsFrom,
  type DecisionId,
  type DecisionReport,
  type RenovateVsSellInputs,
} from "../../../lib/decisions";
import { renovationFigureKind, startingKind } from "../../../lib/ownFigures";
import { NATIONAL_ROI_BY_PROJECT } from "../../../lib/premiumTypes";
import { useAssumptions } from "../AssumptionsContext";
import { useInputProvenance } from "../Lever";
import { useIsSampleHome } from "../workspace/useOpenProperty";
import { useDecisionEdits } from "./DecisionEditsProvider";

const DEFAULT_MONTHS_OF_WORK = 3;

export type SellerDecisionId = Extract<DecisionId, "sell_vs_rent" | "renovate_vs_sell">;

export interface Decision {
  report: DecisionReport;
  insight: DecisionInsight | null;
  /** The ones it rests on, the period first. */
  keyFigures: readonly KeyFigure[];
}

export interface Decisions {
  byId: Record<SellerDecisionId, Decision>;
  /** What the renovation was worked out from, for its form. */
  renovation: RenovateVsSellInputs;
}

/** An insight explains an answer, so there is none until there is one. */
const withInsight = <Inputs,>(report: DecisionReport, insightOf: (inputs: Inputs) => DecisionInsight, inputs: Inputs): Pick<Decision, "report" | "insight"> => ({
  report: clientReport(report),
  insight: report.status === "ok" ? clientInsight(insightOf(inputs)) : null,
});

export default function useDecisions(): Decisions {
  const { assumptions, financing } = useAssumptions();
  const provenance = useInputProvenance();
  const isSampleHome = useIsSampleHome();
  const { projectType, renovation: renovationEdits } = useDecisionEdits().edits;

  const renovation = useMemo(
    () => ({ ...renovateVsSellInputsFrom(assumptions, projectType, DEFAULT_MONTHS_OF_WORK), ...renovationEdits }),
    [assumptions, projectType, renovationEdits],
  );

  const sellVsRent = useMemo(() => withInsight(decideSellVsRent(assumptions), sellVsRentInsight, assumptions), [assumptions]);
  const renovateVsSell = useMemo(() => withInsight(decideRenovateVsSell(renovation), renovateVsSellInsight, renovation), [renovation]);

  const monthly = { mortgagePayment: financing.monthlyMortgagePayment, ownCost: financing.totalMonthlyCost };
  const kindOf: KindOfOrigin = (origin) => startingKind(origin, provenance, isSampleHome);
  return {
    renovation,
    byId: {
      sell_vs_rent: { ...sellVsRent, keyFigures: sellVsRentKeyFigures(assumptions, monthly, kindOf) },
      renovate_vs_sell: {
        ...renovateVsSell,
        keyFigures: renovationKeyFigures(renovation, NATIONAL_ROI_BY_PROJECT[projectType].label, kindOf({ copyOf: "homeValue" }), (field) => renovationFigureKind(field, renovationEdits, provenance, isSampleHome)),
      },
    },
  };
}
