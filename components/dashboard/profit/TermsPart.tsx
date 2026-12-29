"use client";

/**
 * components/dashboard/profit/TermsPart.tsx
 *
 * Each agent's usual split and annual cap, from a day on. New terms are added
 * with their own first day, so a deal that closed before keeps the old ones.
 */

import { useState } from "react";
import { draftOfTerms, newTermsDraft, readTermsDraft, type TermsDraft, type TermsErrors } from "../../../lib/profit/agentForms";
import { capProgress } from "../../../lib/profit/dealProfit";
import { centsText } from "../../../lib/profit/money";
import { SPLIT_BASES, type AgentTerms, type SplitBase } from "../../../lib/profit/types";
import { Card, SecondaryButton } from "../cards";
import ReturnedNote from "../clients/ReturnedNote";
import { DateField } from "../listings/fields";
import { dayText } from "../listings/listingText";
import { SelectField, TextField } from "../personal/fields";
import { Tick } from "../personal/leads/controls";
import { EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { Meter, PrimaryButton } from "../ui";
import { AgentField, CHECK_FIELDS, DeleteQuestion, FieldGroup, NOT_DELETED, NOT_SAVED, ProfitForm } from "./parts";
import { dealsText, termsText } from "./profitText";
import { useKeptDraft } from "../useKeptDraft";
import type { ProfitDesk } from "./useProfitDesk";

const BASE_OPTIONS = (Object.keys(SPLIT_BASES) as SplitBase[]).map((value) => ({ value, label: SPLIT_BASES[value] }));
const MONTH_OPTIONS = Array.from({ length: 12 }, (_, month) => ({ value: String(month + 1).padStart(2, "0"), label: new Date(Date.UTC(2001, month, 1)).toLocaleDateString("en-US", { month: "long", timeZone: "UTC" }) }));

interface PartProps {
  desk: ProfitDesk;
  say: (text: string) => void;
}

function CapFields({ draft, errors, set }: { draft: TermsDraft; errors: TermsErrors; set: (change: Partial<TermsDraft>) => void }) {
  return (
    <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
      <TextField label="Most your agency keeps from their splits in a year ($)" value={draft.cap} inputMode="decimal" error={errors.cap} onChange={(cap) => set({ cap })} />
      <TextField label="Counted toward it already (optional, $)" value={draft.capUsed} inputMode="decimal" error={errors.capUsed} hint="From deals you do not enter here, in the cap year this split starts in." onChange={(capUsed) => set({ capUsed })} />
      <SelectField label="Each cap year starts in" value={draft.capMonth} options={MONTH_OPTIONS} emptyLabel="Choose the month" error={errors.capMonth} onChange={(capMonth) => set({ capMonth })} />
      <TextField label="On day" value={draft.capDay} inputMode="numeric" maxLength={2} error={errors.capDay} onChange={(capDay) => set({ capDay })} />
    </div>
  );
}

function TermsForm({ terms, desk, say, onClose }: PartProps & { terms: AgentTerms | null; onClose: () => void }) {
  // With the version it was made from, also when another owner changes it meanwhile.
  const { draft: typed, setDraft, isReturned, forget } = useKeptDraft(
    `profit:new:terms:${terms?.id ?? ""}`,
    () => ({ id: terms?.id ?? crypto.randomUUID(), version: terms?.version ?? null, form: terms ? draftOfTerms(terms) : newTermsDraft() }),
  );
  const { id, version, form: draft } = typed;
  const [hasTried, setHasTried] = useState(false);
  const { keyOf } = desk.book;
  const read = readTermsDraft(draft, (agent, startsOn) => desk.records.terms.some((other) => other.id !== id && other.startsOn === startsOn && keyOf(other.agent) === keyOf(agent)));
  const errors: TermsErrors = hasTried && "errors" in read ? read.errors : {};
  const set = (change: Partial<TermsDraft>) => setDraft((current) => ({ ...current, form: { ...current.form, ...change } }));
  const save = async (): Promise<string | null> => {
    setHasTried(true);
    if (!("data" in read)) return CHECK_FIELDS;
    const wrong = await desk.save([{ id, kind: "terms", version, data: read.data }]);
    if (wrong !== null) return wrong;
    forget();
    say(`The split for ${read.data.agent.name} is saved.`);
    onClose();
    return null;
  };
  return (
    <ProfitForm title={terms ? "Change this split" : "Add a split"} description="It applies to every deal that closes from its first day on, until a newer split starts. A deal can have its own split." submitLabel="Save split" onSubmit={save} hasErrors={Object.keys(errors).length > 0} onCancel={() => { forget(); say(NOT_SAVED); onClose(); }}>
      <ReturnedNote isShown={isReturned} />
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <AgentField label="Agent" value={draft.agent} people={desk.people} error={errors.agent} onChange={(agent) => set({ agent })} />
        <DateField label="First day" value={draft.startsOn} error={errors.startsOn} onChange={(startsOn) => set({ startsOn })} />
        <TextField label="Goes to the agent (%)" value={draft.split} inputMode="decimal" error={errors.split} onChange={(split) => set({ split })} />
        <SelectField label="Taken from" value={draft.splitBase} options={BASE_OPTIONS} emptyLabel="Choose one" error={errors.splitBase} onChange={(splitBase) => set({ splitBase: splitBase as SplitBase | "" })} />
      </div>
      <FieldGroup title="Annual cap" hint="Once your agency has kept this much from their splits in a cap year, the agent gets all of the split amount until the next one starts.">
        <Tick label="This agent has an annual cap" isOn={draft.hasCap} onChange={(hasCap) => set({ hasCap })} />
        {draft.hasCap && <CapFields draft={draft} errors={errors} set={set} />}
      </FieldGroup>
    </ProfitForm>
  );
}

function CapLine({ name, agentKey, desk }: { name: string; agentKey: string; desk: ProfitDesk }) {
  const { book, records, today } = desk;
  const cap = capProgress(agentKey, records.terms.filter((terms) => book.keyOf(terms.agent) === agentKey), book.results, today);
  if (cap === null) return null;
  return (
    <div className="mt-3 max-w-md">
      <p className="mb-2" style={{ ...TYPE.body, color: COLORS.ink }}>
        {cap.used === cap.limit ? `Cap of ${centsText(cap.limit)} reached` : `${centsText(cap.used)} of the ${centsText(cap.limit)} cap`} since {dayText(cap.from)}
        {cap.unknown > 0 && `. ${dealsText(cap.unknown)} not counted toward it yet, because something is missing`}.
      </p>
      <span className="sr-only">Progress for {name}</span>
      <Meter percent={cap.limit === 0 ? 100 : (cap.used / cap.limit) * 100} />
    </div>
  );
}

export default function TermsPart({ desk, say }: PartProps) {
  /** "new", or the id of the one that is open. */
  const [openId, setOpenId] = useState<string | null>(null);
  const [askedId, setAskedId] = useState<string | null>(null);
  const { records, book } = desk;
  if (openId !== null) return <TermsForm key={openId} terms={records.terms.find(({ id }) => id === openId) ?? null} desk={desk} say={say} onClose={() => setOpenId(null)} />;
  const keys = Array.from(new Set(records.terms.map(({ agent }) => book.keyOf(agent)))).sort((a, b) => (book.names.get(a) ?? "").localeCompare(book.names.get(b) ?? ""));
  const add = <PrimaryButton onClick={() => setOpenId("new")}>Add a split</PrimaryButton>;
  const remove = async (terms: AgentTerms): Promise<string | null> => {
    const wrong = await desk.save([{ id: terms.id, kind: "terms", version: terms.version, data: null }]);
    if (wrong === null) say(`The split for ${terms.agent.name} was deleted.`);
    return wrong;
  };
  if (keys.length === 0) {
    return <Card title="Splits and caps"><EmptyState title="No splits yet" action={add}>Enter each agent&apos;s usual split once, with their annual cap if they have one. Every deal then uses it. Nothing is filled in for you.</EmptyState></Card>;
  }
  return (
    <Card title="Splits and caps" description="An agent's usual split, used for every deal that has no split of its own." action={add}>
      <ul>
        {keys.map((key) => {
          const name = book.names.get(key) ?? "";
          const own = records.terms.filter(({ agent }) => book.keyOf(agent) === key).sort((a, b) => b.startsOn.localeCompare(a.startsOn));
          return (
            <li key={key} className="py-4" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
              <h4 style={{ ...TYPE.subTitle, color: COLORS.ink }}>{name}</h4>
              <CapLine name={name} agentKey={key} desk={desk} />
              <ul className="mt-2 flex flex-col gap-3">
                {own.map((terms) => (
                  <li key={terms.id}>
                    {askedId === terms.id
                      ? <DeleteQuestion subject={`the split of ${name} from ${dayText(terms.startsOn)}`} onDelete={() => remove(terms)} onKeep={() => { setAskedId(null); say(NOT_DELETED); }}>Deals that used it follow the split before it, or wait for one.</DeleteQuestion>
                      : (
                        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                          <p className="min-w-0 flex-1 basis-64" style={{ ...TYPE.body, color: COLORS.inkMuted }}>From {dayText(terms.startsOn)}: {termsText(terms)}{terms.cap !== null && `, with a cap of ${centsText(terms.cap)} a year`}.</p>
                          <span className="flex gap-2">
                            <SecondaryButton size="md" ariaLabel={`Change the split of ${name} from ${dayText(terms.startsOn)}`} onClick={() => setOpenId(terms.id)}>Change</SecondaryButton>
                            <SecondaryButton size="md" ariaLabel={`Delete the split of ${name} from ${dayText(terms.startsOn)}`} onClick={() => setAskedId(terms.id)}>Delete</SecondaryButton>
                          </span>
                        </div>
                      )}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
