"use client";

/**
 * components/dashboard/listings/ActivityForm.tsx
 *
 * Adds or changes one inquiry, showing or offer. Only the day is needed: what
 * is left empty stays unknown.
 */

import { useRef, useState } from "react";
import { missingClientChoice } from "../../../lib/agency/workScope";
import { ACTIVITY_KINDS, MAX_ACTIVITY, MAX_ACTIVITY_NOTE_LENGTH, OFFER_STATUSES, OFFER_STATUS_KEYS, type ActivityKind, type BuyerActivity, type OfferStatus } from "../../../lib/buyerActivity";
import type { Client } from "../../../lib/clients";
import { listingErrors, type Listing } from "../../../lib/listings";
import { useClientPeople } from "../agency/useWorkScope";
import ReturnedNote from "../clients/ReturnedNote";
import { SelectField, TextField } from "../personal/fields";
import { Area } from "../personal/leads/controls";
import { FIX_FIELDS, StepForm } from "../personal/stepParts";
import { useKeptDraft } from "../useKeptDraft";
import { DateField, PRICE_RULE, amountText, readRuled } from "./fields";
import { withChosen } from "./ListingForm";
import { withActivity } from "./activityChange";
import type { PatchListing } from "./useListingDesk";

/** What is in the form. `id` is null for something new. */
export interface ActivityDraft {
  id: string | null;
  kind: ActivityKind;
  on: string | null;
  clientId: string | null;
  note: string;
  amountText: string;
  status: OfferStatus;
  answerBy: string | null;
}

export const newActivity = (kind: ActivityKind, today: string): ActivityDraft => ({ id: null, kind, on: today, clientId: null, note: "", amountText: "", status: "open", answerBy: null });
export const draftOf = ({ id, kind, on, clientId, note, amount, status, answerBy }: BuyerActivity): ActivityDraft =>
  ({ id, kind, on, clientId: clientId ?? null, note, amountText: amountText(amount ?? null), status: status ?? "open", answerBy: answerBy ?? null });

const STATUS_OPTIONS = OFFER_STATUS_KEYS.filter((key) => key !== "open").map((value) => ({ value, label: OFFER_STATUSES[value] }));
const DAY_LABEL: Record<ActivityKind, string> = { inquiry: "Day they asked", showing: "Day of the showing", offer: "Day of the offer" };
const NOTE_HINT: Record<ActivityKind, string> = { inquiry: "What they asked.", showing: "What they said about the home.", offer: "Its terms, such as financing and contingencies." };
const FULL = `A listing keeps up to ${MAX_ACTIVITY} entries. Remove one to add another.`;

/** A real day, checked like the listing's own dates. */
const isRealDay = (listing: Listing, day: string, today: string): boolean => listingErrors([], { ...listing, closesOn: day }, listing.id, today).closesOn === undefined;

function dayErrors(listing: Listing, { kind, on, status, answerBy }: ActivityDraft, today: string): { on?: string; answerBy?: string } {
  const check = "Check this date. The year needs four digits.";
  if (on === null) return { on: "Enter the day." };
  if (!isRealDay(listing, on, today)) return { on: check };
  if (on > today) return { on: "This day is still to come. Enter it once it has happened." };
  if (kind !== "offer" || status !== "open" || answerBy === null) return {};
  if (!isRealDay(listing, answerBy, today)) return { answerBy: check };
  return answerBy < on ? { answerBy: "This is before the day of the offer." } : {};
}

/** The entry as it is kept. What does not belong to its kind is left out. */
function entryOf(draft: ActivityDraft, on: string, amount: number | null, id: string, recordedAt: string): BuyerActivity {
  const { kind, clientId, note, status, answerBy } = draft;
  return {
    id, kind, on, recordedAt, note,
    ...(clientId !== null && { clientId }),
    ...(kind === "offer" && { status, ...(amount !== null && { amount }), ...(status === "open" && answerBy !== null && { answerBy }) }),
  };
}

interface ActivityFormProps {
  draftName: string;
  listing: Listing;
  clients: readonly Client[];
  start: ActivityDraft;
  today: string;
  onPatch: PatchListing;
  onClose: () => void;
}

export default function ActivityForm({ draftName, listing, clients, start, today, onPatch, onClose }: ActivityFormProps) {
  const { scope, labelOf } = useClientPeople();
  const { draft, setDraft, isReturned, isFresh, forget } = useKeptDraft(draftName, () => start);
  const [hasTried, setHasTried] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const idRef = useRef(draft.id ?? `activity-${crypto.randomUUID()}`);
  const isOffer = draft.kind === "offer";
  const name = ACTIVITY_KINDS[draft.kind].toLowerCase();
  const offered = readRuled(isOffer ? draft.amountText : "", PRICE_RULE);
  const errors = { ...dayErrors(listing, draft, today), ...("error" in offered && { amount: offered.error }) };
  const shown: typeof errors = hasTried ? errors : {};
  const set = <Key extends keyof ActivityDraft>(key: Key) => (value: ActivityDraft[Key]) => setDraft((current) => ({ ...current, [key]: value }));

  const save = (): boolean => {
    setHasTried(true);
    const { on } = draft;
    if (on === null || "error" in offered || Object.keys(errors).length > 0) {
      setProblem(FIX_FIELDS);
      return false;
    }
    if (draft.id === null && (listing.activity ?? []).length >= MAX_ACTIVITY) {
      setProblem(FULL);
      return false;
    }
    const wrong = onPatch((current) => withActivity(current, entryOf(draft, on, offered.value, idRef.current, new Date().toISOString())), `The ${name} was saved.`);
    setProblem(wrong);
    if (wrong === null) forget();
    return wrong === null;
  };

  const buyers = clients.filter(({ id }) => id !== listing.clientId).map((client) => ({ value: client.id, label: labelOf(client) }));
  return (
    <StepForm submitLabel={draft.id === null ? `Add the ${name}` : "Save"} skipLabel="Cancel" problem={problem} onSubmit={save} onSaved={onClose} onNext={() => { forget(); onClose(); }} onBack={null} isFocusedOnOpen={isFresh}>
      <ReturnedNote isShown={isReturned} />
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
        <DateField label={DAY_LABEL[draft.kind]} value={draft.on} onChange={set("on")} max={today} error={shown.on} />
        <SelectField label="Buyer (optional)" value={draft.clientId ?? ""} onChange={(value) => set("clientId")(value || null)} options={withChosen(buyers, draft.clientId, missingClientChoice(scope))} emptyLabel="Not one of your clients" />
        {isOffer && (
          <>
            <TextField label="Amount ($, optional)" value={draft.amountText} onChange={set("amountText")} inputMode="decimal" error={shown.amount} />
            <SelectField label="Status" value={draft.status === "open" ? "" : draft.status} onChange={(value) => set("status")(OFFER_STATUS_KEYS.find((key) => key === value) ?? "open")} options={STATUS_OPTIONS} emptyLabel={OFFER_STATUSES.open} />
            {draft.status === "open" && <DateField label="Answer by (optional)" value={draft.answerBy} onChange={set("answerBy")} error={shown.answerBy} />}
          </>
        )}
      </div>
      <Area label="Note (optional)" hint={`${NOTE_HINT[draft.kind]} For your agency only, never on a seller update.`} value={draft.note} rows={2} maxLength={MAX_ACTIVITY_NOTE_LENGTH} onChange={set("note")} />
    </StepForm>
  );
}
