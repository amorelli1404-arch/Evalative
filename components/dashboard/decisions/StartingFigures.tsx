"use client";

/**
 * components/dashboard/decisions/StartingFigures.tsx
 *
 * Said once beside the answer while a home of the reader's own still holds a
 * value or a rent nobody entered (lib/startingNotice.ts). The sample home
 * never needs it: it is called a sample everywhere.
 */

import type { DecisionId } from "../../../lib/decisions";
import { startingFiguresIn } from "../../../lib/enteredFigures";
import { startingNotice, type StartingNotice } from "../../../lib/startingNotice";
import { useAssumptions } from "../AssumptionsContext";
import { Notice } from "../cards";
import { useValuationEvidence } from "../useValuationEvidence";
import { useOpenProperty } from "../workspace/useOpenProperty";
import { useDecisionEdits } from "./DecisionEditsProvider";

/** Null once every figure this decision rests on has been entered, and on the sample home. */
export function useStartingNotice(decision: DecisionId | "all"): StartingNotice | null {
  const { assumptions } = useAssumptions();
  const { id, ownRecord } = useOpenProperty();
  const { edits } = useDecisionEdits();
  // A synced valuation can happen to equal the starting price.
  const { isStartingPrice } = useValuationEvidence();
  if (id === null) return null;
  const starting = startingFiguresIn(assumptions, ownRecord?.confirmed).filter((figure) => figure !== "price" || isStartingPrice);
  return startingNotice({ decision, starting, assumptions, isBalanceTyped: edits.refinance.balance !== undefined });
}

export default function StartingFigures({ notice }: { notice: StartingNotice | null }) {
  return notice && <Notice tone="warning" title={notice.title}>{notice.text}</Notice>;
}
