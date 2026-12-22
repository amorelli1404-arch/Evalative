"use client";

/**
 * components/dashboard/projects/ProjectValue.tsx
 *
 * What the project might add to the sale price
 * (lib/renovationProjects/uplift.ts): a published national average for a
 * matching project type, the user's own figure, or plainly not known.
 */

import { NATIONAL_ROI_BY_PROJECT, PROJECT_TYPES, type ProjectType } from "../../../lib/premiumTypes";
import { projectUplift, type ProjectUplift } from "../../../lib/renovationProjects";
import { Card } from "../cards";
import { COLORS, TYPE } from "../theme";
import { DataTag, Figure, TextAction, formatCurrency, formatEstimate } from "../ui";
import type { ProjectSectionProps } from "./ProjectDetail";
import { MoneyField, Note, SelectField } from "./fields";

const NO_MATCH = "none";
const TYPE_OPTIONS: readonly { value: ProjectType | typeof NO_MATCH; label: string }[] = [
  { value: NO_MATCH, label: "None of these" },
  ...PROJECT_TYPES.map((type) => ({ value: type, label: NATIONAL_ROI_BY_PROJECT[type].label })),
];

function UpliftResult({ uplift }: { uplift: ProjectUplift }) {
  if (uplift.basis === "unknown") {
    return (
      <div>
        <Figure size="sm" color={COLORS.inkMuted}>Not known</Figure>
        <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          {uplift.reason === "needs_cost" ? "Enter at least one cost to apply the national average, or enter your own figure." : "No published average matches this project. Enter your own figure if you have one, for example from a local agent."}
        </p>
      </div>
    );
  }
  if (uplift.basis === "own") {
    return (
      <div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><Figure size="sm">{formatCurrency(uplift.valueAdded)}</Figure><DataTag kind="Your assumption" /></div>
        <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>The figure you entered. Evalative has not checked it.</p>
      </div>
    );
  }
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><Figure size="sm">{formatEstimate(uplift.valueAdded)}</Figure><DataTag kind="Modeled" /></div>
      <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        National average, not a promise. It applies {uplift.recoupPercent}%, the published share of cost returned at sale for “{uplift.typeLabel}”, to this project&apos;s expected total of {formatCurrency(uplift.cost)}. Your home and market may differ.
      </p>
      {uplift.unpricedCount > 0 && <Note tone="caution">Items without a cost are not counted.</Note>}
      <p className="mt-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        Source:{" "}
        <a href={uplift.source.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-[3px]" style={{ color: COLORS.inkMuted, textDecorationColor: COLORS.lineStrong }}>
          {uplift.source.name}<span className="sr-only"> (opens in a new tab)</span>
        </a>
      </p>
    </div>
  );
}

export default function ProjectValue({ project, onChange, onNavigate }: ProjectSectionProps) {
  const uplift = projectUplift(project);
  return (
    <Card
      title="Possible added value"
      titleId="project-value"
      description="What the work might add to the sale price."
      action={<TextAction onClick={() => onNavigate("renovation")}>Open the return calculation</TextAction>}
    >
      <div className="flex flex-col gap-4">
        <SelectField label="Closest published project type" value={project.type ?? NO_MATCH} options={TYPE_OPTIONS} onChange={(value) => onChange({ type: value === NO_MATCH ? null : value })} />
        {uplift.basis !== "national" && <MoneyField label="Your own figure for added value" value={project.ownUplift} onChange={(ownUplift) => onChange({ ownUplift })} />}
        <div className="pt-4" style={{ borderTop: `1px solid ${COLORS.hairline}` }}><UpliftResult uplift={uplift} /></div>
      </div>
    </Card>
  );
}
