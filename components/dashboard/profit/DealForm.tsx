"use client";

/**
 * components/dashboard/profit/DealForm.tsx
 *
 * A closed deal: what came in, what went out, and who worked on it. It can be
 * saved with amounts missing; it then waits under "Not counted yet". What the
 * agency keeps is worked out while the owner types, by the page's own rules.
 */

import { useMemo, useRef, useState } from "react";
import { dealResults, termsOn } from "../../../lib/profit/dealProfit";
import { DEAL_AMOUNTS, MAX_ADDRESS, MAX_DEAL_AGENTS, MAX_NOTE, draftOfDeal, newAgentDraft, newDealDraft, readDealDraft, type AgentDraft, type DealAmount, type DealDraft, type DealErrors, type PayMethod } from "../../../lib/profit/dealForm";
import type { ClosedDeal } from "../../../lib/profit/closedDeals";
import { centsText } from "../../../lib/profit/money";
import { SPLIT_BASES, type ProfitDeal, type SplitBase } from "../../../lib/profit/types";
import { SecondaryButton, StatGrid, StatTile } from "../cards";
import ReturnedNote from "../clients/ReturnedNote";
import { DateField } from "../listings/fields";
import { SelectField, TextField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { useKeptDraft } from "../useKeptDraft";
import { AgentField, CHECK_FIELDS, DeleteQuestion, FieldGroup, ProfitForm } from "./parts";
import { termsText } from "./profitText";
import type { ProfitDesk } from "./useProfitDesk";

export type DealStart = { deal: ProfitDeal } | { from: ClosedDeal | null };

const PAY_METHODS: Record<PayMethod, string> = { usual: "By their usual split", split: "By a split for this deal", amount: "An amount" };
const PAY_OPTIONS = (Object.keys(PAY_METHODS) as PayMethod[]).map((value) => ({ value, label: PAY_METHODS[value] }));
const BASE_OPTIONS = (Object.keys(SPLIT_BASES) as SplitBase[]).map((value) => ({ value, label: SPLIT_BASES[value] }));
const COSTS: readonly DealAmount[] = ["referralFee", "franchiseFee", "otherCosts"];

interface Typed {
  /** Of the record it changes, or made for a new one, so that sending it twice adds it once. */
  id: string;
  version: number | null;
  form: DealDraft;
}

function openedWith(start: DealStart): Typed {
  if ("deal" in start) return { id: start.deal.id, version: start.deal.version, form: draftOfDeal(start.deal) };
  return { id: crypto.randomUUID(), version: null, form: newDealDraft(start.from ?? {}) };
}

/** Named as something new: the shelf lets go of drafts whose client, listing or valuation is gone, and this is none of them. */
const draftNameOf = (start: DealStart): string => ["profit", "new", encodeURIComponent("deal" in start ? start.deal.id : start.from?.sourceKey ?? "")].join(":");

interface AgentRowProps {
  index: number;
  agent: AgentDraft;
  isAlone: boolean;
  closedOn: string | null;
  desk: ProfitDesk;
  errors: DealErrors;
  onChange: (change: Partial<AgentDraft>) => void;
  onRemove: () => void;
}

function UsualTerms({ agent, closedOn, desk }: Pick<AgentRowProps, "agent" | "closedOn" | "desk">) {
  if (agent.agent.name.trim() === "" || closedOn === null) return null;
  const key = desk.book.keyOf(agent.agent);
  const terms = termsOn(desk.records.terms.filter((one) => desk.book.keyOf(one.agent) === key), closedOn);
  return (
    <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>
      {terms === null
        ? `No usual split is entered for ${agent.agent.name} on that day. Add it under Splits, or choose a split for this deal.`
        : `On that day: ${termsText(terms)}${terms.cap === null ? "" : `, with a cap of ${centsText(terms.cap)} a year`}.`}
    </p>
  );
}

function AgentRow({ index, agent, isAlone, closedOn, desk, errors, onChange, onRemove }: AgentRowProps) {
  return (
    <div role="group" aria-label={`Agent ${index + 1}`} className="flex flex-col gap-4 p-4" style={{ border: `1px solid ${COLORS.hairline}`, borderRadius: "var(--ws-radius)" }}>
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
        <AgentField label="Agent" value={agent.agent} people={desk.people} error={errors[`agent${index}`]} onChange={(next) => onChange({ agent: next })} />
        {!isAlone && <TextField label="Their part of the deal (%)" value={agent.share} inputMode="decimal" error={errors[`share${index}`]} hint="Together the agents have 100%." onChange={(share) => onChange({ share })} />}
        <SelectField label="How they are paid" value={agent.method} options={PAY_OPTIONS} onChange={(method) => onChange({ method: method as PayMethod })} />
        {agent.method === "split" && <TextField label="Goes to the agent (%)" value={agent.split} inputMode="decimal" error={errors[`split${index}`]} onChange={(split) => onChange({ split })} />}
        {agent.method === "amount" && <TextField label="Paid to the agent ($)" value={agent.pay} inputMode="decimal" error={errors[`pay${index}`]} onChange={(pay) => onChange({ pay })} />}
      </div>
      {agent.method === "usual" && <UsualTerms agent={agent} closedOn={closedOn} desk={desk} />}
      {!isAlone && <div><SecondaryButton onClick={onRemove} ariaLabel={`Take ${agent.agent.name || `agent ${index + 1}`} off this deal`}>Take off this deal</SecondaryButton></div>}
    </div>
  );
}

/** What the deal comes to as it is typed, among all the others: a cap depends on the deals before it. */
function Outcome({ typed, desk }: { typed: Typed; desk: ProfitDesk }) {
  const result = useMemo(() => {
    const read = readDealDraft(typed.form, desk.today, desk.book.keyOf);
    if (!("data" in read)) return null;
    const saved = desk.records.deals.find(({ id }) => id === typed.id);
    const deal: ProfitDeal = { ...read.data, id: typed.id, version: 1, createdAt: saved?.createdAt ?? new Date().toISOString() };
    return dealResults({ ...desk.records, deals: [...desk.records.deals.filter(({ id }) => id !== typed.id), deal] }, desk.book.keyOf).find((one) => one.deal.id === typed.id) ?? null;
  }, [typed, desk]);
  if (result === null) return <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>What your agency keeps appears here as you fill in the form.</p>;
  if (result.figures === null) return <p style={{ ...TYPE.body, color: COLORS.ink }}>Still missing: {result.missing.join(", ")}. You can save it now and add this later.</p>;
  const { commission, pay, fees, keeps, parts } = result.figures;
  const crossed = parts.filter(({ cap }) => cap !== null && cap.before < cap.limit && cap.after === cap.limit);
  return (
    <div className="flex flex-col gap-3">
      <StatGrid label="This deal">
        <StatTile label="Commission received">{centsText(commission)}</StatTile>
        <StatTile label="Agent pay">{centsText(pay)}</StatTile>
        <StatTile label="Fees and deal costs">{centsText(fees)}</StatTile>
        <StatTile label="Your agency keeps" tone={keeps < 0 ? "negative" : "neutral"}>{centsText(keeps)}</StatTile>
      </StatGrid>
      {crossed.map(({ key, name, cap }) => <p key={key} style={{ ...TYPE.body, color: COLORS.inkMuted }}>{name} reaches the cap of {centsText(cap?.limit ?? 0)} with this deal. The rest goes to the agent.</p>)}
    </div>
  );
}

interface DealFormProps {
  start: DealStart;
  desk: ProfitDesk;
  onSaved: (text: string) => void;
  onCancel: () => void;
}

export default function DealForm({ start, desk, onSaved, onCancel }: DealFormProps) {
  const { draft: typed, setDraft, isReturned, forget } = useKeptDraft<Typed>(draftNameOf(start), () => openedWith(start));
  const [hasTried, setHasTried] = useState(false);
  const [isAsked, setIsAsked] = useState(false);
  const footerRef = useRef<HTMLDivElement>(null);
  const { form } = typed;
  const read = readDealDraft(form, desk.today, desk.book.keyOf);
  const errors: DealErrors = hasTried && "errors" in read ? read.errors : {};
  const set = (change: Partial<DealDraft>) => setDraft((current) => ({ ...current, form: { ...current.form, ...change } }));
  const setAgent = (index: number, change: Partial<AgentDraft>) => setDraft((current) => ({ ...current, form: { ...current.form, agents: current.form.agents.map((agent, at) => (at === index ? { ...agent, ...change } : agent)) } }));
  const isAlone = form.agents.length === 1;
  const amount = (key: DealAmount, hint?: string) => <TextField key={key} label={`${DEAL_AMOUNTS[key]} ($)`} value={form[key]} inputMode="decimal" hint={hint} error={errors[key]} onChange={(value) => set({ [key]: value })} />;

  const save = async (): Promise<string | null> => {
    setHasTried(true);
    if (!("data" in read)) return CHECK_FIELDS;
    const wrong = await desk.save([{ id: typed.id, kind: "deal", version: typed.version, data: read.data }]);
    if (wrong !== null) return wrong;
    forget();
    onSaved(`${read.data.address} is saved.`);
    return null;
  };

  const keep = () => {
    setIsAsked(false);
    window.requestAnimationFrame(() => footerRef.current?.querySelector("button")?.focus());
  };
  const remove = async (): Promise<string | null> => {
    const wrong = await desk.save([{ id: typed.id, kind: "deal", version: typed.version, data: null }], true);
    if (wrong !== null) return wrong;
    forget();
    onSaved(`${form.address} was deleted.`);
    return null;
  };

  return (
    <ProfitForm
      title={"deal" in start ? "Change this deal" : "Enter a closed deal"}
      description="Leave an amount blank if you do not have it yet, and enter 0 if there was none. A deal counts once nothing is missing."
      submitLabel="Save deal"
      onSubmit={save}
      hasErrors={Object.keys(errors).length > 0}
      footer={"deal" in start && (
        <div ref={footerRef} className="mt-6 pt-4" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          {isAsked
            ? <DeleteQuestion subject={start.deal.address} onDelete={remove} onKeep={keep}>The deal and its amounts are deleted, and every total it is in changes.</DeleteQuestion>
            : <SecondaryButton size="md" onClick={() => setIsAsked(true)}>Delete this deal</SecondaryButton>}
        </div>
      )}
      onCancel={() => { forget(); onCancel(); }}
    >
      <ReturnedNote isShown={isReturned} />
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
        <TextField label="Address" value={form.address} maxLength={MAX_ADDRESS} error={errors.address} onChange={(address) => set({ address })} />
        <DateField label="Closing date" value={form.closedOn} max={desk.today} error={errors.closedOn} onChange={(closedOn) => set({ closedOn })} />
        {amount("salePrice", "For your records. It is not part of the profit.")}
      </div>
      <FieldGroup title="Commission and costs">
        <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 xl:grid-cols-4">
          {amount("commission", "Before anybody is paid.")}
          {COSTS.map((key) => amount(key))}
        </div>
      </FieldGroup>
      <FieldGroup title="Agents">
        {form.agents.map((agent, index) => (
          <AgentRow
            // Made anew when somebody is taken off, so that no row keeps the state of the one that was there.
            key={`${form.agents.length} ${index}`} index={index} agent={agent} isAlone={isAlone} closedOn={form.closedOn} desk={desk} errors={errors}
            onChange={(change) => setAgent(index, change)}
            onRemove={() => set({ agents: form.agents.filter((_, at) => at !== index) })}
          />
        ))}
        {errors.agents && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{errors.agents}</p>}
        <div className="flex flex-wrap items-center gap-4">
          {form.agents.length < MAX_DEAL_AGENTS && <TextAction className="min-h-[44px]" onClick={() => set({ agents: [...form.agents, newAgentDraft()] })}>Add a co-agent</TextAction>}
        </div>
        <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
          <SelectField label="Splits on this deal are taken from" value={form.splitBase} options={BASE_OPTIONS} emptyLabel="What is usual for each agent" onChange={(splitBase) => set({ splitBase: splitBase as SplitBase | "" })} />
          <TextField label="Note (optional)" value={form.note} maxLength={MAX_NOTE} onChange={(note) => set({ note })} />
        </div>
      </FieldGroup>
      <FieldGroup title="What your agency keeps"><Outcome typed={typed} desk={desk} /></FieldGroup>
    </ProfitForm>
  );
}
