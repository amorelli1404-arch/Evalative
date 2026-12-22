/**
 * lib/renovationRecovery.ts
 *
 * Where the bars of the renovation comparison start and end. Every project
 * is drawn on one scale, either as a share of its own cost, with a mark at
 * 100% for a cost recovered in full, or in dollars, where a bar is as long
 * as the project costs. Geometry only: the figures come in already worked
 * out.
 */

export type RecoveryMeasure = "share" | "dollars";

export interface RecoveryInput {
  cost: number;
  /** What resale is estimated to return. */
  recovered: number;
}

/** Positions along the plot, in percent of its width. */
export interface RecoveryBar {
  costEnd: number;
  recoveredEnd: number;
  /** The recovery runs past the end of the scale and is cut off there. */
  isCut: boolean;
}

export interface RecoveryScale {
  /** The value at the right-hand end: a percentage, or dollars. */
  end: number;
  /** Where a cost recovered in full sits. Null in dollars, where each bar has its own end. */
  fullAt: number | null;
  bars: RecoveryBar[];
}

const FULL_PERCENT = 100;
/** Leaves room past the 100% mark, so it never sits on the edge of the plot. */
const SHARE_END_MIN = 120;
/** One very large figure of the reader's own must not press every other bar flat. */
const SHARE_END_MAX = 200;
const SHARE_END_STEP = 20;
const NO_BAR: RecoveryBar = { costEnd: 0, recoveredEnd: 0, isCut: false };

/** The share of a cost that resale returns, to one decimal. Null without a cost. */
export function recoveredPercent(cost: number, recovered: number): number | null {
  if (!Number.isFinite(cost) || !Number.isFinite(recovered) || cost <= 0) return null;
  return Math.round((recovered / cost) * 1000) / 10;
}

function shareScale(projects: readonly RecoveryInput[]): RecoveryScale {
  const shares = projects.map(({ cost, recovered }) => recoveredPercent(cost, recovered));
  const largest = Math.max(0, ...shares.map((share) => share ?? 0));
  const end = Math.min(SHARE_END_MAX, Math.max(SHARE_END_MIN, Math.ceil(largest / SHARE_END_STEP) * SHARE_END_STEP));
  const fullAt = (FULL_PERCENT / end) * 100;
  const bars = shares.map((share) => (share === null ? NO_BAR : { costEnd: fullAt, recoveredEnd: Math.min(100, (share / end) * 100), isCut: share > end }));
  return { end, fullAt, bars };
}

function dollarScale(projects: readonly RecoveryInput[]): RecoveryScale {
  const priced = projects.filter(({ cost, recovered }) => recoveredPercent(cost, recovered) !== null);
  const end = Math.max(1, ...priced.flatMap(({ cost, recovered }) => [cost, recovered]));
  const bars = projects.map(({ cost, recovered }) => (
    recoveredPercent(cost, recovered) === null ? NO_BAR : { costEnd: (cost / end) * 100, recoveredEnd: (recovered / end) * 100, isCut: false }
  ));
  return { end, fullAt: null, bars };
}

export function recoveryScale(projects: readonly RecoveryInput[], measure: RecoveryMeasure): RecoveryScale {
  return measure === "share" ? shareScale(projects) : dollarScale(projects);
}

/** The ids with the largest share recovered first; projects without a cost keep their place at the end. */
export function orderByRecovery(projects: readonly { id: string; cost: number; valueAdded: number }[]): string[] {
  const share = (project: { cost: number; valueAdded: number }) => recoveredPercent(project.cost, project.valueAdded) ?? -1;
  return [...projects].sort((a, b) => share(b) - share(a)).map((project) => project.id);
}
