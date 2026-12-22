/**
 * lib/renovationStakes.ts
 *
 * The renovation projects in dollars rather than percentages: how much of
 * each project's cost comes back at resale and how much does not. A 36%
 * return on a large addition loses far more money than a 74% return on a
 * bathroom, which a percentage ranking hides. Works only from the cost and
 * value-added figures calculateProjectROI already produced.
 */

export interface RenovationStakeInput {
  type: string;
  label: string;
  costEstimate: number;
  valueAdded: number;
}

export interface RenovationStake extends RenovationStakeInput {
  /** Cost that resale does not return; 0 when the project pays for itself. */
  notRecovered: number;
  /** Value added beyond the cost; 0 when the project does not pay for itself. */
  gain: number;
}

export interface RenovationStakesSummary {
  /** Least money lost first. */
  rows: RenovationStake[];
  largestCost: number;
  leastLost: RenovationStake;
  mostLost: RenovationStake;
}

export function summarizeRenovationStakes(projects: readonly RenovationStakeInput[]): RenovationStakesSummary | null {
  const rows = projects
    .filter((project) => project.costEstimate > 0)
    .map((project) => {
      const difference = project.valueAdded - project.costEstimate;
      return { ...project, notRecovered: Math.max(0, -difference), gain: Math.max(0, difference) };
    })
    .sort((a, b) => a.notRecovered - b.notRecovered || b.gain - a.gain);
  if (rows.length === 0) return null;
  return { rows, largestCost: Math.max(...rows.map((row) => row.costEstimate)), leastLost: rows[0], mostLost: rows[rows.length - 1] };
}
