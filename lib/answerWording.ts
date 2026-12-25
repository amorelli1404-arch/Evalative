/**
 * lib/answerWording.ts
 *
 * A decision's answer as it is shown. "Buy" from the rent-or-buy decision and
 * "Pass" from the investment verdict can both be right for one home, because
 * the first is about living there and the second about renting it out. So the
 * first says which question it answers (lib/verdictCopy.ts does the same for
 * the second).
 */

import type { DecisionReady } from "./decisions";

export function answerInWords({ id, recommendedKey, recommendation }: Pick<DecisionReady, "id" | "recommendedKey" | "recommendation">): string {
  return id === "rent_vs_buy" && recommendedKey === "buy" ? `${recommendation}, if you plan to live here` : recommendation;
}
