/**
 * lib/kitchenRenovation/timeline.ts
 *
 * A planning timeline for the selected work. The durations are Evalative's
 * PLANNING ASSUMPTIONS in working days -- no published source was found for
 * phase durations -- and the UI labels them so. Phases run in sequence in
 * the order a kitchen is normally built; each depends on the one before it.
 */

import type { KitchenConfig } from "./estimate";

export interface TimelinePhase {
  key: string;
  label: string;
  minDays: number;
  maxDays: number;
  /** Waiting time (ordering, fabrication, curing), not days of work on site. */
  isWaiting?: boolean;
  detail: string;
  /** The phase that must finish first, or null for the first phase. */
  dependsOn: string | null;
}

export interface RenovationTimeline {
  phases: TimelinePhase[];
  minDays: number;
  maxDays: number;
  minWeeks: number;
  maxWeeks: number;
}

const WORKING_DAYS_PER_WEEK = 5;
const NEW_CABINETS: readonly KitchenConfig["cabinets"][] = ["stock", "semi_custom", "custom"];
const SLAB_WORKTOPS: readonly KitchenConfig["worktop"][] = ["quartz", "granite", "marble", "porcelain"];

type PhaseDraft = Omit<TimelinePhase, "dependsOn">;

export function buildTimeline(config: KitchenConfig): RenovationTimeline {
  const { extras } = config;
  const drafts: PhaseDraft[] = [];
  const newCabinets = NEW_CABINETS.includes(config.cabinets);
  const strippingOut = newCabinets || config.worktop !== "retain" || config.flooring !== "retain";

  if (strippingOut) drafts.push({ key: "demolition", label: "Demolition", minDays: 1, maxDays: 3, detail: "Strip out what is being replaced and clear the waste." });
  if (extras.plumbingRelocation || extras.electricalUpgrade || config.layoutChange) {
    drafts.push({ key: "rough_in", label: "Plumbing and electrical work", minDays: 2, maxDays: 5, detail: "Move or add pipes, circuits and outlets before surfaces are closed. Inspections can add waiting time." });
  }
  if (config.flooring !== "retain" || extras.ceilingWork || extras.wallPainting) {
    drafts.push({ key: "surfaces", label: "Flooring and wall preparation", minDays: 2, maxDays: 5, detail: "Ceiling repairs, wall preparation and painting, then the new floor." });
  }
  if (config.cabinets === "repaint" || config.cabinets === "reface") {
    drafts.push({ key: "cabinets", label: config.cabinets === "repaint" ? "Cabinet repainting" : "Cabinet refacing", minDays: 3, maxDays: 7, detail: "Doors and fronts are usually finished off site, so the kitchen stays usable for part of this." });
  }
  if (newCabinets) drafts.push({ key: "cabinets", label: "Cabinet installation", minDays: 2, maxDays: 5, detail: "Custom and semi-custom cabinets also have an ordering lead time before work starts, which is not counted here." });
  if (extras.island) drafts.push({ key: "island", label: "Island installation", minDays: 1, maxDays: 2, detail: "Set and fix the island once the floor and main cabinets are in." });
  if (config.worktop !== "retain") {
    if (SLAB_WORKTOPS.includes(config.worktop)) {
      drafts.push({ key: "worktop_fabrication", label: "Countertop templating and fabrication", minDays: 5, maxDays: 15, isWaiting: true, detail: "Stone and porcelain slabs are measured after the cabinets are fixed, then cut off site." });
    }
    drafts.push({ key: "worktops", label: "Countertop installation", minDays: 1, maxDays: 2, detail: "Fit the countertops, then the sink cut-out and joints." });
  }
  if (extras.backsplash || extras.sinkAndTap || extras.lighting) {
    drafts.push({ key: "fit_out", label: "Backsplash, sink and lighting", minDays: 1, maxDays: 3, detail: "Tile the backsplash, connect the sink and faucet, fit the lights." });
  }
  if (extras.appliances) drafts.push({ key: "appliances", label: "Appliances", minDays: 1, maxDays: 1, detail: "Deliver, place and connect the appliances." });
  if (drafts.length > 0) drafts.push({ key: "finishing", label: "Finishing", minDays: 1, maxDays: 3, detail: "Sealing, touch-ups, snagging and cleaning." });

  const phases: TimelinePhase[] = drafts.map((phase, index) => ({ ...phase, dependsOn: index === 0 ? null : drafts[index - 1].key }));
  const minDays = phases.reduce((sum, phase) => sum + phase.minDays, 0);
  const maxDays = phases.reduce((sum, phase) => sum + phase.maxDays, 0);
  return {
    phases,
    minDays,
    maxDays,
    minWeeks: Math.ceil(minDays / WORKING_DAYS_PER_WEEK),
    maxWeeks: Math.ceil(maxDays / WORKING_DAYS_PER_WEEK),
  };
}
