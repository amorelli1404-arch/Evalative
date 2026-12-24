"use client";

/**
 * components/dashboard/RenovationComparison.tsx
 *
 * Every renovation project in one list, on one scale: what it costs, what a
 * sale is estimated to return, and the share of the cost that comes back,
 * against a mark for a cost recovered in full. The checked ones make up the
 * plan below. The bars can be drawn in dollars instead, because a share
 * hides how much money a large project puts at stake.
 */

import { useEffect, useRef, useState, type RefObject } from "react";
import { MAX_LABEL_LENGTH, MAX_PLAN_PROJECTS, customProject } from "../../lib/renovationPlan";
import { recoveryScale, type RecoveryMeasure, type RecoveryScale } from "../../lib/renovationRecovery";
import RenovationProjectRow, { PART_COLOR, partFill } from "./RenovationProjectRow";
import RenovationStakes from "./RenovationStakes";
import SlidingTabs from "./SlidingTabs";
import { Card, SecondaryButton } from "./cards";
import styles from "./renovationComparison.module.css";
import { COLORS, TYPE } from "./theme";
import { INPUT_STYLE, TextAction, formatCurrency } from "./ui";
import type { RenovationPlanState } from "./useRenovationPlan";

const MEASURES = [{ key: "share", label: "Percent of cost" }, { key: "dollars", label: "Dollars" }] as const;
const HEAD_STYLE = { ...TYPE.fieldLabel, color: COLORS.inkMuted };

function ScaleHeading({ measure, scale }: { measure: RecoveryMeasure; scale: RecoveryScale }) {
  if (measure === "dollars" || scale.fullAt === null) return <span className="flex justify-between"><span>$0</span><span>{formatCurrency(scale.end)}</span></span>;
  return (
    <span className={`block ${styles.headScale}`}>
      <span className={`text-right ${styles.fullLabel}`} style={{ right: `${100 - scale.fullAt}%`, color: COLORS.ink, borderRight: `2px solid ${COLORS.ink}` }}>
        100%: cost<br />recovered in full
      </span>
    </span>
  );
}

function ListHeading({ measure, scale }: { measure: RecoveryMeasure; scale: RecoveryScale }) {
  return (
    <div className={styles.head} style={HEAD_STYLE} aria-hidden="true">
      <span>Project</span>
      <span>Estimated cost</span>
      <span>Resale recovery</span>
      <span>Recovered</span>
      <ScaleHeading measure={measure} scale={scale} />
      <span className="text-right">After selling costs</span>
    </div>
  );
}

function Legend({ measure, hasBeyond }: { measure: RecoveryMeasure; hasBeyond: boolean }) {
  const keys = [
    { label: "Returned at resale", part: PART_COLOR.returned },
    { label: "Cost not recovered", part: PART_COLOR.missing },
    ...(hasBeyond ? [{ label: "Returned beyond the cost", part: PART_COLOR.beyond }] : []),
  ];
  return (
    <p className="flex flex-wrap items-center gap-x-5 gap-y-1 pt-3" style={{ ...TYPE.source, color: COLORS.inkMuted, borderTop: `1px solid ${COLORS.hairline}` }}>
      {keys.map(({ label, part }) => (
        <span key={label} className="inline-flex items-center gap-2"><span aria-hidden="true" className="ws-print-ink" style={{ width: 14, height: 10, borderRadius: 3, ...partFill(part) }} />{label}</span>
      ))}
      {measure === "share"
        ? <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="ws-print-mark" style={{ width: 2, height: 14, backgroundColor: COLORS.ink }} />100%: cost recovered in full</span>
        : <span>Each bar is as long as the project costs.</span>}
    </p>
  );
}

function AddProject({ plan, fieldRef }: { plan: RenovationPlanState; fieldRef: RefObject<HTMLInputElement> }) {
  const [label, setLabel] = useState("");
  const canAdd = plan.projects.length < MAX_PLAN_PROJECTS;
  const add = () => {
    if (!canAdd) return;
    plan.add(customProject(`own-${Date.now().toString(36)}`, label));
    setLabel("");
  };
  return (
    <div className="no-print flex flex-wrap items-end gap-3">
      <label className="block grow max-w-sm">
        <span className="block mb-1.5" style={{ ...TYPE.fieldLabel, fontWeight: 400, color: COLORS.inkMuted }}>Add a project of your own</span>
        <input
          ref={fieldRef}
          type="text"
          value={label}
          maxLength={MAX_LABEL_LENGTH}
          placeholder="New roof, flooring, paint…"
          onChange={(event) => setLabel(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") add(); }}
          disabled={!canAdd}
          className="ws-input w-full h-11 px-3 text-[16px] border"
          style={INPUT_STYLE}
        />
      </label>
      <SecondaryButton size="md" onClick={add} disabled={!canAdd}>Add</SecondaryButton>
      {!canAdd && <span className="pb-3" style={{ ...TYPE.source, color: COLORS.inkMuted }}>A plan holds up to {MAX_PLAN_PROJECTS} projects.</span>}
    </div>
  );
}

export default function RenovationComparison({ plan, onOpenKitchen }: { plan: RenovationPlanState; onOpenKitchen?: () => void }) {
  const [measure, setMeasure] = useState<RecoveryMeasure>("share");
  const { projects, summary } = plan;
  const addFieldRef = useRef<HTMLInputElement>(null);
  // Its Remove button goes with a project, so the keyboard moves to the field for the next one, once that is enabled again.
  const [removedCount, setRemovedCount] = useState(0);
  useEffect(() => {
    if (removedCount > 0) addFieldRef.current?.focus();
  }, [removedCount]);
  const scale = recoveryScale(projects.map(({ cost, valueAdded }) => ({ cost, recovered: valueAdded })), measure);
  return (
    <Card
      titleId="renovation-comparison-title"
      title="Compare projects"
      description="Put your own quote in any row and its figures follow. Check the projects you are considering to add them to the plan below."
      action={<SlidingTabs label="Show the bars as" options={MEASURES} active={measure} onChange={setMeasure} />}
    >
      <RenovationStakes projects={projects} />
      <div className={`mt-5 ${styles.list}`}>
        <ListHeading measure={measure} scale={scale} />
        <ul aria-label="Renovation projects">
          {projects.map((project, index) => (
            <RenovationProjectRow
              key={project.id}
              project={project}
              result={summary.projects.find((result) => result.id === project.id)}
              bar={scale.bars[index]}
              fullAt={scale.fullAt}
              onPatch={(change) => plan.patch(project.id, change)}
              onRemove={() => { plan.remove(project.id); setRemovedCount((count) => count + 1); }}
            />
          ))}
        </ul>
      </div>
      <Legend measure={measure} hasBeyond={scale.bars.some((bar) => bar.recoveredEnd > bar.costEnd)} />
      <div className="mt-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <AddProject plan={plan} fieldRef={addFieldRef} />
        {onOpenKitchen && (
          <p className="no-print flex flex-wrap items-baseline gap-x-3 gap-y-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
            Planning a kitchen? Price it item by item and compare finishes.
            <TextAction onClick={onOpenKitchen}>Open the kitchen cost estimate</TextAction>
          </p>
        )}
      </div>
    </Card>
  );
}
