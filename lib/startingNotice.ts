/**
 * lib/startingNotice.ts
 *
 * What a decision says above its answer while a saved property
 * still holds a value or a rent nobody entered. Saving a property with only a
 * name leaves both at the model's starting figures, and an answer on those
 * is not about that property.
 */

import type { DecisionId } from "./decisions";
import type { StartingFigure } from "./enteredFigures";
import type { PropertyAssumptions } from "./premiumTypes";

export interface StartingNotice {
  title: string;
  text: string;
}

export const STARTING_NOTICE_TITLE = "This answer is not about this property yet.";

const usd = (value: number): string => `$${Math.round(value).toLocaleString("en-US")}`;

/** Which of the two each decision is worked out from. The renovation reads no rent, and a refinance only the loan behind the value. */
const READS: Record<DecisionId | "all", readonly StartingFigure[]> = {
  rent_vs_buy: ["price", "rent"],
  sell_vs_rent: ["price", "rent"],
  renovate_vs_sell: ["price"],
  refinance: ["price"],
  all: ["price", "rent"],
};

interface StartingNoticeInput {
  decision: DecisionId | "all";
  /** From startingFiguresIn (lib/enteredFigures.ts). Empty for the sample home, which says so itself. */
  starting: readonly StartingFigure[];
  assumptions: Pick<PropertyAssumptions, "homeValue" | "monthlyRent">;
  /** The balance was typed in, so the property's value no longer decides it. */
  isBalanceTyped: boolean;
}

/** Null when the answer rests on the reader's own figures. An empty figure is asked for by the decision itself. */
export function startingNotice({ decision, starting, assumptions, isBalanceTyped }: StartingNoticeInput): StartingNotice | null {
  const { homeValue, monthlyRent } = assumptions;
  const isUsed = (figure: StartingFigure, value: number) => value > 0 && starting.includes(figure) && READS[decision].includes(figure);
  const hasPrice = isUsed("price", homeValue);
  const hasRent = isUsed("rent", monthlyRent);
  if (decision === "refinance") {
    if (!hasPrice || isBalanceTyped) return null;
    return { title: STARTING_NOTICE_TITLE, text: `What is still owed comes from a starting value of ${usd(homeValue)}. Enter the balance from your client's latest mortgage statement.` };
  }
  const parts = [...(hasPrice ? [`a starting value of ${usd(homeValue)}`] : []), ...(hasRent ? [`a starting rent of ${usd(monthlyRent)} a month`] : [])];
  if (parts.length === 0) return null;
  return { title: STARTING_NOTICE_TITLE, text: `It uses ${parts.join(" and ")}. Enter the real figures to see the answer.` };
}
