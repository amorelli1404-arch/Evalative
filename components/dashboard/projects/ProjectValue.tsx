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
import { COLORS, TYPE } from "../theme";
import { DataTag, Figure, SectionHeader, TextAction, formatCurrency, formatEstimate } from "../ui";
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
        <p className="mt-2" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
          {uplift.reason === "needs_cost" ? "Enter at least one cost to apply the national average, or enter your own figure." : "No published average matches this project. Enter your own figure if you have one, for example from a local agent."}
        </p>
      </div>
    );
  }
  if (uplift.basis === "own") {
    return (
      <div>
        <DataTag kind="Your assumption" />
        <div className="mt-2"><Figure size="sm">{formatCurrency(uplift.valueAdded)}</Figure></div>
        <p className="mt-2" style={{ ...TYPE.body, color: COLORS.inkMuted }}>The figure you entered. Evalative has not checked it.</p>
      </div>
    );
  }
  return (
    <div>
      <DataTag kind="Modelled" />
      <div className="mt-2"><Figure size="sm">{formatEstimate(uplift.valueAdded)}</Figure></div>
      <p className="mt-2" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
        National average, not a promise. It applies {uplift.recoupPercent}%, the published share of cost returned at sale for “{uplift.typeLabel}”, to this project&apos;s expected total of {formatCurrency(uplift.cost)}. Your home and market may differ.
      </p>
      {uplift.unpricedCount > 0 && <Note tone="caution">Items without a cost are not counted.</Note>}
      <p className="mt-2" style={{ ...TYPE.source, color: COLORS.inkMuted }}>
        Source:{" "}
        <a href={uplift.source.url} target="_blank" rel="noopener noreferrer" className="ws-link" style={{ color: COLORS.inkMuted }}>
          {uplift.source.name}<span className="sr-only"> (opens in a new tab)</span>
        </a>
      </p>
    </div>
  );
}

export default function ProjectValue({ project, onChange, onNavigate }: ProjectSectionProps) {
  const uplift = projectUplift(project);
  return (
    <section aria-label="Possible added value">
      <SectionHeader
        level="sub"
        title="Possible added value"
        description="What the work might add to the sale price."
        action={<TextAction onClick={() => onNavigate("renovation")}>Open the return calculation</TextAction>}
      />
      <div className="grid md:grid-cols-2 gap-8">
        <div className="flex flex-col gap-4 max-w-sm">
          <SelectField label="Closest published project type" value={project.type ?? NO_MATCH} options={TYPE_OPTIONS} onChange={(value) => onChange({ type: value === NO_MATCH ? null : value })} />
          {uplift.basis !== "national" && <MoneyField label="Your own figure for added value" value={project.ownUplift} onChange={(ownUplift) => onChange({ ownUplift })} />}
        </div>
        <UpliftResult uplift={uplift} />
      </div>
    </section>
  );
}
