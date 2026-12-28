"use client";

/**
 * components/dashboard/profit/CostsPart.tsx
 *
 * What the owner spends on one agent, such as leads or software, once or
 * every month. The owner decides what is put down to whom.
 */

import { useState } from "react";
import { draftOfCost, newCostDraft, readCostDraft, type CostDraft, type CostErrors } from "../../../lib/profit/agentForms";
import { MAX_NOTE } from "../../../lib/profit/dealForm";
import { centsText } from "../../../lib/profit/money";
import { COST_KINDS, type AgentCost, type CostKind } from "../../../lib/profit/types";
import { Card, SecondaryButton } from "../cards";
import ReturnedNote from "../clients/ReturnedNote";
import { DateField } from "../listings/fields";
import { dayText } from "../listings/listingText";
import { SelectField, TextField } from "../personal/fields";
import { Tick } from "../personal/leads/controls";
import { EmptyState } from "../states";
import { DataTable, PrimaryButton, type DataTableColumn } from "../ui";
import { AgentField, CHECK_FIELDS, DeleteQuestion, NOT_DELETED, NOT_SAVED, ProfitForm } from "./parts";
import { useKeptDraft } from "../useKeptDraft";
import type { ProfitDesk } from "./useProfitDesk";

const KIND_OPTIONS = (Object.keys(COST_KINDS) as CostKind[]).map((value) => ({ value, label: COST_KINDS[value] }));

export function whenText({ startsOn, isMonthly, endsOn }: AgentCost): string {
  if (!isMonthly) return dayText(startsOn);
  return `Every month from ${dayText(startsOn)}${endsOn === null ? "" : ` to ${dayText(endsOn)}`}`;
}

interface PartProps {
  desk: ProfitDesk;
  say: (text: string) => void;
}

function CostForm({ cost, desk, say, onClose }: PartProps & { cost: AgentCost | null; onClose: () => void }) {
  // With the version it was made from, also when another owner changes it meanwhile.
  const { draft: typed, setDraft, isReturned, forget } = useKeptDraft(
    `profit:new:cost:${cost?.id ?? ""}`,
    () => ({ id: cost?.id ?? crypto.randomUUID(), version: cost?.version ?? null, form: cost ? draftOfCost(cost) : newCostDraft() }),
  );
  const { id, version, form: draft } = typed;
  const [hasTried, setHasTried] = useState(false);
  const read = readCostDraft(draft);
  const errors: CostErrors = hasTried && "errors" in read ? read.errors : {};
  const set = (change: Partial<CostDraft>) => setDraft((current) => ({ ...current, form: { ...current.form, ...change } }));
  const save = async (): Promise<string | null> => {
    setHasTried(true);
    if (!("data" in read)) return CHECK_FIELDS;
    const wrong = await desk.save([{ id, kind: "cost", version, data: read.data }]);
    if (wrong !== null) return wrong;
    forget();
    say(`The cost for ${read.data.agent.name} is saved.`);
    onClose();
    return null;
  };
  return (
    <ProfitForm title={cost ? "Change this cost" : "Add a cost"} description="Only what you spend on this one agent. A cost of one deal belongs with the deal." submitLabel="Save cost" onSubmit={save} hasErrors={Object.keys(errors).length > 0} onCancel={() => { forget(); say(NOT_SAVED); onClose(); }}>
      <ReturnedNote isShown={isReturned} />
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <AgentField label="Agent" value={draft.agent} people={desk.people} error={errors.agent} onChange={(agent) => set({ agent })} />
        <SelectField label="What it was for" value={draft.kind} options={KIND_OPTIONS} emptyLabel="Choose one" error={errors.kind} onChange={(kind) => set({ kind: kind as CostKind | "" })} />
        <TextField label={draft.isMonthly ? "Amount each month ($)" : "Amount ($)"} value={draft.amount} inputMode="decimal" error={errors.amount} onChange={(amount) => set({ amount })} />
        <DateField label={draft.isMonthly ? "First day" : "Day"} value={draft.startsOn} error={errors.startsOn} onChange={(startsOn) => set({ startsOn })} />
      </div>
      <Tick label="It comes back every month" isOn={draft.isMonthly} onChange={(isMonthly) => set({ isMonthly })} />
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        {draft.isMonthly && <DateField label="Last day (optional)" value={draft.endsOn} error={errors.endsOn} hint="When the price changes, end this one and add a new one." onChange={(endsOn) => set({ endsOn })} />}
        <TextField label="Note (optional)" value={draft.note} maxLength={MAX_NOTE} onChange={(note) => set({ note })} />
      </div>
    </ProfitForm>
  );
}

export default function CostsPart({ desk, say }: PartProps) {
  /** "new", or the id of the one that is open. */
  const [openId, setOpenId] = useState<string | null>(null);
  const [askedId, setAskedId] = useState<string | null>(null);
  const { records: { costs }, book } = desk;
  if (openId !== null) return <CostForm key={openId} cost={costs.find(({ id }) => id === openId) ?? null} desk={desk} say={say} onClose={() => setOpenId(null)} />;
  const nameOf = (cost: AgentCost): string => book.names.get(book.keyOf(cost.agent)) ?? cost.agent.name;
  const labelOf = (cost: AgentCost): string => `${COST_KINDS[cost.kind].toLowerCase()} for ${nameOf(cost)}, ${centsText(cost.amount)}`;
  const add = <PrimaryButton onClick={() => setOpenId("new")}>Add a cost</PrimaryButton>;
  const remove = async (cost: AgentCost): Promise<string | null> => {
    const wrong = await desk.save([{ id: cost.id, kind: "cost", version: cost.version, data: null }]);
    if (wrong === null) say(`The cost for ${nameOf(cost)} was deleted.`);
    return wrong;
  };
  if (costs.length === 0) {
    return <Card title="Agent costs"><EmptyState title="No costs yet" action={add}>Add what you spend on one agent, such as leads or software. It is taken off what your agency keeps from their deals.</EmptyState></Card>;
  }
  const asked = costs.find(({ id }) => id === askedId);
  const columns: DataTableColumn<AgentCost>[] = [
    { key: "agent", label: "Agent", isRowHeader: true, cell: nameOf, sortValue: nameOf },
    { key: "kind", label: "For", cell: ({ kind, note }) => (note === "" ? COST_KINDS[kind] : `${COST_KINDS[kind]}: ${note}`) },
    { key: "when", label: "When", cell: whenText, sortValue: ({ startsOn }) => startsOn, sortFirstDirection: "descending" },
    { key: "amount", label: "Amount", isNumeric: true, cell: ({ amount, isMonthly }) => `${centsText(amount)}${isMonthly ? " a month" : ""}`, sortValue: ({ amount }) => amount },
    {
      key: "actions", label: "Actions",
      cell: (cost) => (
        <span className="flex flex-wrap gap-2">
          <SecondaryButton size="md" ariaLabel={`Change ${labelOf(cost)}`} onClick={() => setOpenId(cost.id)}>Change</SecondaryButton>
          <SecondaryButton size="md" ariaLabel={`Delete ${labelOf(cost)}`} onClick={() => setAskedId(cost.id)}>Delete</SecondaryButton>
        </span>
      ),
    },
  ];
  return (
    <Card title="Agent costs" description="Taken off what your agency keeps from each agent's deals." action={add}>
      {asked && <div className="mb-4"><DeleteQuestion key={asked.id} subject={labelOf(asked)} onDelete={() => remove(asked)} onKeep={() => { setAskedId(null); say(NOT_DELETED); }}>Past months change as well.</DeleteQuestion></div>}
      <DataTable caption="Agent costs" columns={columns} rows={costs} rowKey={({ id }) => id} mobile="stack" defaultSort={{ key: "when", direction: "descending" }} />
    </Card>
  );
}
