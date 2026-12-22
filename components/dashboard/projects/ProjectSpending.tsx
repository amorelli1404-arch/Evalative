"use client";

/**
 * components/dashboard/projects/ProjectSpending.tsx
 *
 * A project's budget and its line items: what each was expected to cost,
 * what it did cost, and what is left. Totals come from
 * lib/renovationProjects/figures.ts.
 */

import { useState } from "react";
import { PROJECT_LIMITS, emptyItem, patchEntry, projectSpending, withoutEntry, type LineItem, type ProjectSpending as Spending } from "../../../lib/renovationProjects";
import { Card, ChangingFigure, SecondaryButton, StatGrid, StatTile } from "../cards";
import { COLORS, TYPE } from "../theme";
import { Meter, formatCurrency, formatSignedCurrency } from "../ui";
import type { ProjectSectionProps } from "./ProjectDetail";
import { LEVEL_WITH_FIELDS, MoneyField, Note, RemoveAction, TextField, useFocusAfterRemove } from "./fields";
import { newId } from "./useRenovationProjects";

const RULE = `1px solid ${COLORS.hairline}`;

function Total({ label, value, isOver = false }: { label: string; value: number | null; isOver?: boolean }) {
  return (
    <StatTile label={label} tone={isOver ? "negative" : "neutral"}>
      {value === null ? <span style={{ ...TYPE.body, color: COLORS.inkMuted }}>Not entered</span> : <ChangingFigure value={value} format={formatCurrency} />}
    </StatTile>
  );
}

function budgetSentence({ state, remaining, projectedRemaining }: Spending): { text: string; tone: "plain" | "caution" | "risk" } {
  if (state === "no_budget") return { text: "Enter a budget limit to see what is left of it.", tone: "plain" };
  if (state === "over") return { text: `Over budget by ${formatCurrency(Math.abs(remaining ?? 0))}.`, tone: "risk" };
  if (state === "heading_over") return { text: `Spending is inside the budget so far, but the expected total is ${formatCurrency(Math.abs(projectedRemaining ?? 0))} over it.`, tone: "caution" };
  if (projectedRemaining === null) return { text: "No costs entered yet, so the whole budget is left.", tone: "plain" };
  return { text: `Inside the budget. The expected total leaves ${formatCurrency(projectedRemaining)}.`, tone: "plain" };
}

function SpendingSummary({ spending }: { spending: Spending }) {
  const { budget, actual, state, unpricedCount, overrun, overrunCount } = spending;
  const sentence = budgetSentence(spending);
  const isOver = state === "over";
  return (
    <div className="min-w-0">
      <StatGrid isPaired label="Budget and costs so far">
        <Total label="Estimated" value={spending.estimated} />
        <Total label="Spent so far" value={actual} />
        <Total label="Expected total" value={spending.projected} />
        <Total label={isOver ? "Over budget" : "Left in the budget"} value={isOver ? Math.abs(spending.remaining ?? 0) : spending.remaining} isOver={isOver} />
      </StatGrid>
      {budget !== null && budget > 0 && actual !== null && (
        <div className="mt-4"><Meter percent={(actual / budget) * 100} color={isOver ? COLORS.clay : COLORS.accent} /></div>
      )}
      <div className="mt-3 flex flex-col gap-1">
        <Note tone={sentence.tone}>{sentence.text}</Note>
        {overrun !== null && (
          <Note>
            {overrun === 0 ? "Spending matches the estimate" : `Spending is ${formatCurrency(Math.abs(overrun))} ${overrun > 0 ? "more" : "less"} than estimated`} on the {overrunCount} {overrunCount === 1 ? "item that has" : "items that have"} both figures.
          </Note>
        )}
        {unpricedCount > 0 && <Note tone="caution">{unpricedCount} {unpricedCount === 1 ? "item has" : "items have"} no cost yet, so the real total will be higher.</Note>}
        <Note>The expected total uses what you spent where you entered it, and the estimate where you did not.</Note>
      </div>
    </div>
  );
}

/** One line of the cost list. On wide screens the rows share their columns, headed by the first row's labels. */
const ROW_GRID = "grid grid-cols-2 md:grid-cols-[minmax(0,1fr)_8rem_8rem_8.5rem_auto] gap-3 items-start";

function ItemRow({ item, isFirst, isNew, onChange, onRemove }: { item: LineItem; isFirst: boolean; isNew: boolean; onChange: (change: Partial<Omit<LineItem, "id">>) => void; onRemove: () => void }) {
  const difference = item.actual !== null && item.estimated !== null ? item.actual - item.estimated : null;
  const name = item.label.trim() || "Unnamed item";
  return (
    <li className="py-3" style={{ borderTop: RULE }}>
      <div role="group" aria-label={name} className={ROW_GRID}>
        <div className="col-span-2 md:col-span-1"><TextField label="Item" value={item.label} maxLength={PROJECT_LIMITS.label} placeholder="Tile, plumbing labor, permits" autoFocus={isNew} isUnderHeading={!isFirst} onChange={(label) => onChange({ label })} /></div>
        <MoneyField label="Estimated" value={item.estimated} isUnderHeading={!isFirst} onChange={(estimated) => onChange({ estimated })} />
        <MoneyField label="Actual" value={item.actual} isUnderHeading={!isFirst} onChange={(actual) => onChange({ actual })} />
        <p className={`min-h-[44px] flex items-center ${isFirst ? LEVEL_WITH_FIELDS : ""}`} style={{ ...TYPE.source, color: difference !== null && difference > 0 ? COLORS.ochre : COLORS.inkMuted }}>
          {difference === null ? "No comparison yet" : difference === 0 ? "As estimated" : `${formatSignedCurrency(difference)} against the estimate`}
        </p>
        <RemoveAction what={name} isEmpty={item.label.trim() === "" && item.estimated === null && item.actual === null} className={isFirst ? LEVEL_WITH_FIELDS : ""} onRemove={onRemove} />
      </div>
    </li>
  );
}

export default function ProjectSpending({ project, onChange }: ProjectSectionProps) {
  const [addedId, setAddedId] = useState<string | null>(null);
  const { addRef, focusAdd } = useFocusAfterRemove();
  const spending = projectSpending(project);
  const isFull = project.items.length >= PROJECT_LIMITS.items;

  const add = () => {
    const id = newId();
    setAddedId(id);
    onChange({ items: [...project.items, emptyItem(id)] });
  };
  const remove = (id: string) => {
    focusAdd();
    onChange({ items: withoutEntry(project.items, id) });
  };

  return (
    <Card title="Budget and costs" titleId="project-costs" description="Enter what you expect each part to cost, then what it did cost.">
      <div className="grid lg:grid-cols-[12rem_minmax(0,1fr)] gap-x-6 gap-y-4">
        <div className="max-w-[14rem]"><MoneyField label="Budget limit" value={project.budget} onChange={(budget) => onChange({ budget })} /></div>
        <SpendingSummary spending={spending} />
      </div>
      {project.origin && <p className="mt-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Started from: {project.origin.text} Figures you have changed since are your own.</p>}
      {project.items.length > 0 && (
        <ul className="mt-5">
          {project.items.map((item, index) => (
            <ItemRow key={item.id} item={item} isFirst={index === 0} isNew={item.id === addedId} onChange={(change) => onChange({ items: patchEntry(project.items, item.id, change) })} onRemove={() => remove(item.id)} />
          ))}
        </ul>
      )}
      <div ref={addRef} className="mt-3">
        {isFull ? <Note>A project holds up to {PROJECT_LIMITS.items} items.</Note> : <SecondaryButton onClick={add}>Add an item</SecondaryButton>}
      </div>
    </Card>
  );
}
