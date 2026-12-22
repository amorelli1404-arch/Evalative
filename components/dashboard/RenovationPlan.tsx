"use client";

/**
 * components/dashboard/RenovationPlan.tsx
 *
 * Several renovation projects considered together (lib/renovationPlan.ts):
 * check the ones being considered, set your own cost and value for each, add
 * projects of your own, and see the totals, what drags the plan down, and
 * the best set for a budget. Kept in this browser per property.
 */

import { useEffect, useMemo, useState } from "react";
import { calculateFinancing, toFinancingInputs } from "../../lib/premiumTypes";
import {
  DEFAULT_PLAN_SETTINGS,
  MAX_MONTHS_OF_WORK,
  MAX_PLAN_PROJECTS,
  bestWithinBudget,
  customProject,
  defaultPlanProjects,
  planVerdict,
  readPlan,
  readPlanSettings,
  summarisePlan,
  withCost,
  withValueAdded,
  writePlan,
  writePlanSettings,
  type PlanProject,
  type SavedPlanSettings,
} from "../../lib/renovationPlan";
import { useAssumptions } from "./AssumptionsContext";
import { motion } from "framer-motion";
import { EASE_EDITORIAL } from "./motion";
import { useOpenProperty } from "./workspace/useOpenProperty";
import { COLORS, FONT_FAMILY, TYPE, alpha } from "./theme";
import { INPUT_STYLE, NumberField, Panel, PrimaryButton, SectionHeader, SourceNote, StatRow, TextAction, formatCurrency, formatSignedCurrency } from "./ui";

function browserStore(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * What the checked work takes out (cost plus carrying) against what it adds to
 * the sale price, on one scale. Selling costs come off the added value; the
 * net figure beside it already counts them.
 */
function MoneyBars({ cost, carrying, valueAdded, netGain }: { cost: number; carrying: number; valueAdded: number; netGain: number }) {
  const out = cost + carrying;
  const scale = Math.max(out, valueAdded, 1);
  const width = (value: number) => `${(value / scale) * 100}%`;
  const grow = { initial: { scaleX: 0 }, whileInView: { scaleX: 1 }, viewport: { once: true }, transition: { duration: 0.6, ease: EASE_EDITORIAL }, style: { transformOrigin: "left" } };
  const rows = [
    { label: "Money out", value: out, segments: [{ key: "cost", value: cost, color: COLORS.clay }, { key: "carrying", value: carrying, color: alpha(COLORS.clay, 0.45) }] },
    { label: "Added to sale price", value: valueAdded, segments: [{ key: "value", value: valueAdded, color: COLORS.moss }] },
  ];
  return (
    <div className="mb-5">
      <div className="flex items-baseline justify-between gap-4 mb-3">
        <span style={{ ...TYPE.fieldLabel, color: COLORS.inkFaint }}>Left after selling and carrying costs</span>
        <span style={{ ...TYPE.stat, color: netGain >= 0 ? COLORS.moss : COLORS.clay }}>{formatSignedCurrency(netGain)}</span>
      </div>
      <div className="flex flex-col gap-2.5">
        {rows.map((row) => (
          <div key={row.label}>
            <div className="flex justify-between mb-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
              <span>{row.label}</span>
              <span style={{ ...TYPE.figure, fontSize: "13px", color: COLORS.ink }}>{formatCurrency(row.value)}</span>
            </div>
            <div className="h-2.5 w-full" style={{ backgroundColor: COLORS.hairline, borderRadius: 2 }}>
              <motion.div className="h-full flex" {...grow} style={{ ...grow.style, width: width(row.value) }}>
                {row.segments.filter((segment) => segment.value > 0).map((segment) => (
                  <span key={segment.key} className="h-full" style={{ width: `${(segment.value / Math.max(row.value, 1)) * 100}%`, backgroundColor: segment.color }} />
                ))}
              </motion.div>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkFaint }}>
        Money out is the work (solid) plus carrying the home while it is done (light).
      </p>
    </div>
  );
}

export default function RenovationPlan() {
  const { assumptions } = useAssumptions();
  const { id: propertyId } = useOpenProperty();
  const [projects, setProjects] = useState<PlanProject[]>(defaultPlanProjects);
  const [planSettings, setPlanSettings] = useState<SavedPlanSettings>(DEFAULT_PLAN_SETTINGS);
  const { budget, monthsOfWork } = planSettings;
  const [isSaveRefused, setIsSaveRefused] = useState(false);
  const [newLabel, setNewLabel] = useState("");

  // Read after mount (and when the property changes) so server and first browser render agree.
  useEffect(() => {
    const store = browserStore();
    setProjects(store ? readPlan(store, propertyId) : defaultPlanProjects());
    setPlanSettings(store ? readPlanSettings(store, propertyId) : DEFAULT_PLAN_SETTINGS);
    setIsSaveRefused(false);
  }, [propertyId]);

  const update = (change: (current: PlanProject[]) => PlanProject[]) => {
    const next = change(projects);
    const store = browserStore();
    setProjects(next);
    setIsSaveRefused(store === null || !writePlan(store, propertyId, next));
  };
  const updateSettings = (change: Partial<SavedPlanSettings>) => {
    const next = { ...planSettings, ...change };
    const store = browserStore();
    setPlanSettings(next);
    setIsSaveRefused(store === null || !writePlanSettings(store, propertyId, next));
  };
  const patch = (id: string, change: (project: PlanProject) => PlanProject) => update((current) => current.map((p) => (p.id === id ? change(p) : p)));

  const monthlyCarryingCost = useMemo(() => Math.round(calculateFinancing(toFinancingInputs(assumptions)).totalMonthlyCost), [assumptions]);
  const settings = { sellingCostPercent: assumptions.sellingCostPercent, monthsOfWork, monthlyCarryingCost };
  const summary = summarisePlan(projects, settings);
  const resultOf = (id: string) => summary.projects.find((result) => result.id === id);
  const labelOf = (id: string) => projects.find((p) => p.id === id)?.label ?? id;
  const choice = bestWithinBudget(projects, budget, assumptions.sellingCostPercent);
  const canAdd = projects.length < MAX_PLAN_PROJECTS;

  const addProject = () => {
    if (!canAdd) return;
    update((current) => [...current, customProject(`own-${Date.now().toString(36)}`, newLabel)]);
    setNewLabel("");
  };

  return (
    <section aria-label="Renovation plan">
      <SectionHeader
        title="Your renovation plan"
        description="Check the projects you are considering and put in your own figures. The plan adds them up after selling costs and the cost of carrying the home while the work is done."
      />

      {isSaveRefused && (
        <p role="alert" className="mb-4" style={{ ...TYPE.caption, color: COLORS.clay }}>
          This browser did not save your last change, because its storage is full or blocked. The plan stays on screen until you leave this view.
        </p>
      )}

      <div style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
        {projects.map((project) => {
          const result = resultOf(project.id);
          return (
            <div
              key={project.id}
              className="grid md:grid-cols-12 gap-x-6 gap-y-3 py-4 px-3 items-end"
              style={{
                borderBottom: `1px solid ${COLORS.hairline}`,
                borderLeft: `2px solid ${project.isSelected ? COLORS.accent : "transparent"}`,
                backgroundColor: project.isSelected ? alpha(COLORS.accent, 0.06) : "transparent",
                transition: "background-color var(--ws-fast) ease, border-color var(--ws-fast) ease",
              }}
            >
              <label className="md:col-span-4 flex items-center gap-3 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
                <input type="checkbox" className="h-4 w-4 shrink-0" style={{ accentColor: COLORS.accent }} checked={project.isSelected} onChange={(event) => patch(project.id, (p) => ({ ...p, isSelected: event.target.checked }))} />
                <span>
                  <span className="block" style={{ fontWeight: 600 }}>{project.label}</span>
                  <span className="block text-[13px]" style={{ color: COLORS.inkMuted }}>
                    {project.basis === "national" ? "National survey figures" : "Your figures"}
                  </span>
                </span>
              </label>
              <div className="md:col-span-3">
                <NumberField label="Cost ($)" value={project.cost} step={500} min={0} onChange={(value) => patch(project.id, (p) => withCost(p, value))} />
              </div>
              <div className="md:col-span-3">
                <NumberField label="Adds to sale price ($)" value={project.valueAdded} step={500} min={0} onChange={(value) => patch(project.id, (p) => withValueAdded(p, value))} />
              </div>
              <div className="md:col-span-2 text-sm tabular-nums" style={{ fontFamily: FONT_FAMILY.mono, color: !result?.isComplete ? COLORS.inkMuted : result.paysForItself ? COLORS.moss : COLORS.clay }}>
                {result?.isComplete ? formatSignedCurrency(result.netGain) : "Enter both"}
                {!project.type && (
                  <button type="button" onClick={() => update((current) => current.filter((p) => p.id !== project.id))} className="ws-link block text-[13px] mt-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
                    Remove
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-end gap-3 mt-4 mb-8">
        <label className="block grow max-w-sm">
          <span className="block mb-1.5 text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Add a project of your own</span>
          <input
            type="text"
            value={newLabel}
            maxLength={60}
            placeholder="New roof, flooring, paint…"
            onChange={(event) => setNewLabel(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") addProject(); }}
            disabled={!canAdd}
            className="ws-input w-full px-2.5 py-2 text-sm border"
            style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.body }}
          />
        </label>
        <PrimaryButton onClick={addProject} disabled={!canAdd}>Add</PrimaryButton>
        {!canAdd && <span className="text-[13px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>A plan holds up to {MAX_PLAN_PROJECTS} projects.</span>}
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Panel tone="accent">
          <p className="mb-5" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{planVerdict(summary)}</p>
          {summary.selectedCount > 0 && <MoneyBars cost={summary.totalCost} carrying={summary.carryingCost} valueAdded={summary.totalValueAdded} netGain={summary.netGain} />}
          <StatRow label="Total cost" value={formatCurrency(summary.totalCost)} />
          <StatRow label="Added to sale price" value={formatCurrency(summary.totalValueAdded)} />
          <StatRow label={`Carrying costs (${monthsOfWork} mo × ${formatCurrency(monthlyCarryingCost)})`} value={formatCurrency(summary.carryingCost)} />
          <StatRow label="Left after selling and carrying costs" value={formatSignedCurrency(summary.netGain)} strong />
          <StatRow label="Return on the money spent" value={summary.returnPercent === null ? "—" : `${summary.returnPercent}%`} />
          <div className="mt-4 max-w-[12rem]">
            <NumberField label="Months of work" value={monthsOfWork} step={1} min={0} max={MAX_MONTHS_OF_WORK} onChange={(value) => updateSettings({ monthsOfWork: value })} />
          </div>
          {(summary.dragIds.length > 0 || summary.missedIds.length > 0 || summary.incompleteIds.length > 0) && (
            <ul className="text-sm list-disc pl-5 mt-4 space-y-1" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
              {summary.dragIds.length > 0 && <li>Loses money at sale: {summary.dragIds.map(labelOf).join(", ")}. Dropping it improves the plan.</li>}
              {summary.missedIds.length > 0 && <li>Not checked, but would add to the gain: {summary.missedIds.map(labelOf).join(", ")}.</li>}
              {summary.incompleteIds.length > 0 && <li>Not counted until it has a cost and a value: {summary.incompleteIds.map(labelOf).join(", ")}.</li>}
            </ul>
          )}
        </Panel>

        <Panel>
          <p className="text-sm mb-3" style={{ fontFamily: FONT_FAMILY.body, fontWeight: 600, color: COLORS.ink }}>Best use of a budget</p>
          <div className="max-w-[14rem] mb-3">
            <NumberField label="Budget ($)" value={budget} step={1000} min={0} onChange={(value) => updateSettings({ budget: value })} />
          </div>
          {budget <= 0 ? (
            <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Enter a budget to see which projects gain the most within it.</p>
          ) : choice.ids.length === 0 ? (
            <p className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>No project that gains money at sale fits within {formatCurrency(budget)} at these figures.</p>
          ) : (
            <>
              <p className="text-sm leading-relaxed mb-2" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
                {choice.ids.map(labelOf).join(" + ")}: {formatCurrency(choice.totalCost)} spent, {formatCurrency(choice.netGain)} ahead after selling costs, {formatCurrency(choice.left)} of the budget left.
              </p>
              <TextAction onClick={() => update((current) => current.map((p) => ({ ...p, isSelected: choice.ids.includes(p.id) })))}>Check exactly these</TextAction>
            </>
          )}
          <p className="text-[13px] mt-3" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>Every combination is checked. Carrying costs are not included here because they depend on how long the chosen work takes.</p>
        </Panel>
      </div>

      <div className="mt-4">
        <SourceNote>
          Starting figures are published US national averages, not local quotes; replace them with a contractor&apos;s quote and a local agent&apos;s view of the value added.
          Nothing here inspects the home: wiring, plumbing, damp and structure cannot be judged from a photo or a survey. Kept in this browser for this property.
        </SourceNote>
      </div>
    </section>
  );
}
