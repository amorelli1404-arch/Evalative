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
import AnimatedNumber from "../AnimatedNumber";
import { COLORS, TYPE } from "../theme";
import { Eyebrow, Figure, Meter, SectionHeader, TextAction, formatCurrency, formatSignedCurrency } from "../ui";
import type { ProjectSectionProps } from "./ProjectDetail";
import { MoneyField, Note, RemoveAction, TextField, useFocusAfterRemove } from "./fields";
import { newId } from "./useRenovationProjects";

const RULE = `1px solid ${COLORS.hairline}`;

function Total({ label, value, color }: { label: string; value: number | null; color?: string }) {
  return (
    <div className="py-4 min-w-0">
      <Eyebrow>{label}</Eyebrow>
      {value === null
        ? <span style={{ ...TYPE.body, color: COLORS.inkFaint }}>Not entered</span>
        : <Figure size="sm" color={color}><AnimatedNumber value={value} format={formatCurrency} /></Figure>}
    </div>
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
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6" style={{ borderTop: RULE, borderBottom: RULE }}>
        <Total label="Estimated" value={spending.estimated} />
        <Total label="Spent so far" value={actual} />
        <Total label="Expected total" value={spending.projected} />
        <Total label={isOver ? "Over budget" : "Left in the budget"} value={isOver ? Math.abs(spending.remaining ?? 0) : spending.remaining} color={isOver ? COLORS.clay : undefined} />
      </div>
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

function ItemRow({ item, isNew, onChange, onRemove }: { item: LineItem; isNew: boolean; onChange: (change: Partial<Omit<LineItem, "id">>) => void; onRemove: () => void }) {
  const difference = item.actual !== null && item.estimated !== null ? item.actual - item.estimated : null;
  const name = item.label.trim() || "Unnamed item";
  return (
    <li className="py-4" style={{ borderBottom: RULE }}>
      <div role="group" aria-label={name} className="grid grid-cols-2 md:grid-cols-12 gap-x-4 gap-y-3 items-end">
        <div className="col-span-2 md:col-span-5"><TextField label="Item" value={item.label} maxLength={PROJECT_LIMITS.label} placeholder="Tile, plumbing labor, permits" autoFocus={isNew} onChange={(label) => onChange({ label })} /></div>
        <div className="md:col-span-2"><MoneyField label="Estimated" value={item.estimated} onChange={(estimated) => onChange({ estimated })} /></div>
        <div className="md:col-span-2"><MoneyField label="Actual" value={item.actual} onChange={(actual) => onChange({ actual })} /></div>
        <p className="md:col-span-3 md:pb-2" style={{ ...TYPE.caption, color: difference !== null && difference > 0 ? COLORS.ochre : COLORS.inkMuted }}>
          {difference === null ? "No comparison yet" : difference === 0 ? "As estimated" : `${formatSignedCurrency(difference)} against the estimate`}
        </p>
        <div className="col-span-2 md:col-span-12">
          <RemoveAction what={name} isEmpty={item.label.trim() === "" && item.estimated === null && item.actual === null} onRemove={onRemove} />
        </div>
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
    <section aria-label="Budget and costs">
      <SectionHeader level="sub" title="Budget and costs" description="Enter what you expect each part to cost, then what it did cost." />
      <div className="max-w-[14rem] mb-6"><MoneyField label="Budget limit" value={project.budget} onChange={(budget) => onChange({ budget })} /></div>
      <SpendingSummary spending={spending} />
      {project.origin && <p className="mt-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Started from: {project.origin.text} Figures you have changed since are your own.</p>}
      {project.items.length > 0 && (
        <ul className="mt-6" style={{ borderTop: RULE }}>
          {project.items.map((item) => (
            <ItemRow key={item.id} item={item} isNew={item.id === addedId} onChange={(change) => onChange({ items: patchEntry(project.items, item.id, change) })} onRemove={() => remove(item.id)} />
          ))}
        </ul>
      )}
      <div ref={addRef} className="mt-4 flex flex-wrap items-baseline gap-4">
        {isFull ? <Note>A project holds up to {PROJECT_LIMITS.items} items.</Note> : <TextAction onClick={add}>Add an item</TextAction>}
      </div>
    </section>
  );
}
