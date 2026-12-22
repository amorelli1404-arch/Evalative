/**
 * One sentence saying how rent and running costs move across a holding period.
 *
 * Every projection figure compounds rent by the rent growth assumption and
 * running costs by the cost inflation assumption. With both at zero they are
 * held at today's figures. The notes beside those figures use this sentence so
 * the wording always matches the numbers.
 */

export interface GrowthAssumptions {
  annualRentGrowthPercent: number;
  annualCostInflationPercent: number;
}

function rate(value: number): string {
  return `${Number(value.toFixed(2))}%`;
}

function isMoving(value: number): boolean {
  return Number.isFinite(value) && value !== 0;
}

/** Lower-case clause, for use mid-sentence. */
export function rentAndCostClause(assumptions: GrowthAssumptions): string {
  const rentMoves = isMoving(assumptions.annualRentGrowthPercent);
  const costsMove = isMoving(assumptions.annualCostInflationPercent);
  if (!rentMoves && !costsMove) return "rent and running costs are held at today's figures";
  const rent = rentMoves ? `rent changes by ${rate(assumptions.annualRentGrowthPercent)} a year` : "rent is held at today's figure";
  const costs = costsMove ? `running costs by ${rate(assumptions.annualCostInflationPercent)} a year` : "running costs are held at today's figures";
  return `${rent} and ${costs}`;
}

/** The same clause as a full sentence. */
export function rentAndCostSentence(assumptions: GrowthAssumptions): string {
  const clause = rentAndCostClause(assumptions);
  return `${clause.charAt(0).toUpperCase()}${clause.slice(1)}.`;
}
