/**
 * lib/stagePath.ts
 *
 * The geometry of the chart over the property photo: what has been recorded
 * as a solid line up to today, and the years ahead as a dotted one. The two
 * parts have their own time scales, split at today, because a few months of
 * records would vanish beside ten years. Values share one scale.
 */

import { linearScale, paddedDomain } from "./chartScale";
import type { SeriesPoint } from "./marketHistory";

/** Share of the width the recorded part takes, when there is one. */
export const RECORDED_SHARE = 0.3;
const DOMAIN_PADDING = 0.1;
const MIN_RECORDED = 2;

export interface StageBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface StagePoint {
  x: number;
  y: number;
}

export interface StagePath {
  /** Null when fewer than two different values have been recorded before today. */
  recorded: string | null;
  recordedFrom: string | null;
  ahead: string;
  /** One point per year ahead; the first is today. */
  points: StagePoint[];
  domain: [number, number];
  yOf: (value: number) => number;
}

const toPath = (points: readonly StagePoint[]) => points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");

export function buildStagePath(past: readonly SeriesPoint[], ahead: readonly number[], today: Date, box: StageBox): StagePath {
  const now = today.getTime();
  const before = past.filter((point) => Date.parse(point.date) < now);
  const hasRecorded = before.length >= MIN_RECORDED;
  const values = hasRecorded ? [...before.map((point) => point.value), ...ahead] : [...ahead];
  const [low, high] = paddedDomain(values, DOMAIN_PADDING);
  const yOf = linearScale([low, high], [box.bottom, box.top]);

  const split = hasRecorded ? box.left + (box.right - box.left) * RECORDED_SHARE : box.left;
  const yearX = linearScale([0, Math.max(1, ahead.length - 1)], [split, box.right]);
  const points = ahead.map((value, year) => ({ x: yearX(year), y: yOf(value) }));

  if (!hasRecorded) return { recorded: null, recordedFrom: null, ahead: toPath(points), points, domain: [low, high], yOf };
  const dateX = linearScale([Date.parse(before[0].date), now], [box.left, split]);
  // Ends at today's value, so the two lines meet.
  const recorded = toPath([...before.map((point) => ({ x: dateX(Date.parse(point.date)), y: yOf(point.value) })), points[0]]);
  return { recorded, recordedFrom: before[0].date, ahead: toPath(points), points, domain: [low, high], yOf };
}

/** Where a half dial's stroke is after `share` percent of it, from the left end over the top. */
export function pointOnDial(share: number, radius: number, centerX: number, centerY: number): StagePoint {
  const angle = Math.PI * (1 - Math.min(100, Math.max(0, share)) / 100);
  return { x: centerX + radius * Math.cos(angle), y: centerY - radius * Math.sin(angle) };
}
