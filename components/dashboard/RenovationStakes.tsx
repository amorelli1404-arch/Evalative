"use client";

/**
 * components/dashboard/RenovationStakes.tsx
 *
 * What the comparison comes to in dollars, in two sentences: the project
 * that leaves the most of its cost unrecovered, and the one that leaves the
 * least. A percentage alone hides how much money is at stake.
 */

import type { PlanProject } from "../../lib/renovationPlan";
import { summarizeRenovationStakes, type RenovationStake } from "../../lib/renovationStakes";
import { COLORS, TYPE } from "./theme";
import { formatCurrency } from "./ui";

/** A project of the reader's own with no resale figure yet would read as a total loss, so it waits. */
const isCompared = (project: PlanProject): boolean => project.type !== undefined || project.valueAdded > 0;

function leastText({ label, gain, notRecovered }: RenovationStake): string {
  if (gain > 0) return `${label} risks the least: it is estimated to return ${formatCurrency(gain)} more than it costs.`;
  return notRecovered === 0 ? `${label} risks the least: it breaks even.` : `${label} risks the least: ${formatCurrency(notRecovered)} is not recovered.`;
}

export default function RenovationStakes({ projects }: { projects: readonly PlanProject[] }) {
  const summary = summarizeRenovationStakes(projects.filter(isCompared).map(({ id, label, cost, valueAdded }) => ({ type: id, label, costEstimate: cost, valueAdded })));
  if (!summary) return null;
  const { leastLost, mostLost } = summary;
  return (
    <p className="max-w-3xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
      <strong style={{ fontWeight: 600, color: COLORS.ink }}>
        {mostLost.notRecovered === 0
          ? "At these costs, every project recovers its full cost."
          : `${mostLost.label} leaves the most unrecovered: ${formatCurrency(mostLost.notRecovered)}.`}
      </strong>
      {leastLost.type !== mostLost.type && <> {leastText(leastLost)}</>}
    </p>
  );
}
