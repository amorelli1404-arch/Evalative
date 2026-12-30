"use client";

/**
 * components/dashboard/listings/SellerUpdateForm.tsx
 *
 * What the agent adds to the week's figures before the update is prepared:
 * a note, the next steps, and what is shown only when asked for. The paper
 * is under it as it will print.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { MAX_UPDATE_NOTE_LENGTH, MAX_UPDATE_STEPS, MAX_UPDATE_STEP_LENGTH, WEEK_DAYS, type SellerUpdate } from "../../../lib/buyerActivity";
import type { PresentationDocument } from "../../../lib/listingPresentation";
import type { Listing } from "../../../lib/listings";
import { NO_EXTRAS, canShowNet, readSteps, sellerUpdateOf, type SellerUpdateFigures, type UpdateExtras } from "../../../lib/sellerUpdate";
import ReturnedNote from "../clients/ReturnedNote";
import { Area, Tick } from "../personal/leads/controls";
import { StepForm } from "../personal/stepParts";
import { COLORS, TYPE } from "../theme";
import { useKeptDraft } from "../useKeptDraft";
import { FairHousingNote } from "../valuations/ClientText";
import { PaperSheet } from "./SellerUpdatePaper";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;

interface UpdateDraft {
  note: string;
  steps: string;
  extras: UpdateExtras;
}

/** What the paper cannot say yet, and where to enter it. */
function gapsOf({ week, typicalDays, daysOnMarket, competing }: SellerUpdateFigures, { stage }: Listing, missingFacts: readonly string[]): string[] {
  return [
    ...(week === null ? [`Nothing is recorded for the last ${WEEK_DAYS} days. Add it under Buyer activity, or confirm there that the week was quiet.`] : []),
    ...(stage === "active" && daysOnMarket === null ? ["The day it went on the market is not entered, so its days on market and the counts since it was listed are not on it."] : []),
    ...(daysOnMarket !== null && typicalDays === null ? ["There are no typical days on market to compare with. Enter your MLS figure under Price review, or import sold homes under Market records. A looked-up figure is not printed for clients."] : []),
    ...(competing !== null ? [] : [missingFacts.length > 0 ? `Similar homes are left out: the ${missingFacts.join(" and ")} of this home ${missingFacts.length > 1 ? "are" : "is"} not known. Add it to the property.` : "Similar homes are left out: no file from the last 30 days has any for sale nearby."]),
  ];
}

interface SellerUpdateFormProps {
  draftName: string;
  listing: Listing;
  figures: SellerUpdateFigures;
  missingFacts: readonly string[];
  /** The paper for an update, with what is shown on this one only. */
  paperOf: (update: SellerUpdate, extras: UpdateExtras) => PresentationDocument;
  /** Keeps it with the listing. Returns what went wrong, or null. */
  onPrepare: (update: SellerUpdate, extras: UpdateExtras) => string | null;
  onCancel: () => void;
}

export default function SellerUpdateForm({ draftName, listing, figures, missingFacts, paperOf, onPrepare, onCancel }: SellerUpdateFormProps) {
  const { draft, setDraft, isReturned, isFresh, forget } = useKeptDraft<UpdateDraft>(draftName, () => ({ note: "", steps: "", extras: NO_EXTRAS }));
  const [id] = useState(() => `update-${crypto.randomUUID()}`);
  const [hasTried, setHasTried] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  // It opens where the button that was pressed used to be. One that returned opened by itself, and leaves the focus alone.
  useEffect(() => { if (isFresh) rootRef.current?.querySelector("textarea")?.focus(); }, [isFresh]);
  const read = readSteps(draft.steps);
  const hasAmounts = (listing.activity ?? []).some(({ amount }) => amount !== undefined);
  const canShow: UpdateExtras = { offerAmounts: hasAmounts, netProceeds: canShowNet(listing) };
  const extras: UpdateExtras = { offerAmounts: draft.extras.offerAmounts && canShow.offerAmounts, netProceeds: draft.extras.netProceeds && canShow.netProceeds };
  const update = sellerUpdateOf(figures, id, draft.note, "error" in read ? [] : read.steps);
  const gaps = useMemo(() => gapsOf(figures, listing, missingFacts), [figures, listing, missingFacts]);
  const setExtra = (key: keyof UpdateExtras) => (isOn: boolean) => setDraft((current) => ({ ...current, extras: { ...current.extras, [key]: isOn } }));

  const prepare = (): boolean => {
    setHasTried(true);
    if ("error" in read) return false;
    const wrong = onPrepare(update, extras);
    setProblem(wrong);
    if (wrong === null) forget();
    return wrong === null;
  };

  return (
    <div ref={rootRef} className="no-print flex min-w-0 flex-col gap-5">
      <StepForm submitLabel="Prepare the update" skipLabel="Cancel" problem={problem} onSubmit={prepare} onNext={() => { forget(); onCancel(); }} onSaved={() => undefined} onBack={null}>
        <ReturnedNote isShown={isReturned} />
        {gaps.length > 0 && (
          <div>
            <p style={{ ...BODY, fontWeight: 600 }}>Not on it yet</p>
            <ul className="mt-1 list-disc pl-5" style={MUTED}>{gaps.map((gap) => <li key={gap} className="py-0.5">{gap}</li>)}</ul>
          </div>
        )}
        <div>
          <Area label="Your note to your client (optional)" hint="Shown under From your agent. What buyers said, and what you did this week. Leave out buyers' names." value={draft.note} rows={4} maxLength={MAX_UPDATE_NOTE_LENGTH} onChange={(note) => setDraft((current) => ({ ...current, note }))} />
          <FairHousingNote />
        </div>
        <Area label="Next steps (optional)" hint={`One on each line, up to ${MAX_UPDATE_STEPS}.`} error={hasTried && "error" in read ? read.error : undefined} value={draft.steps} rows={3} maxLength={MAX_UPDATE_STEPS * (MAX_UPDATE_STEP_LENGTH + 2)} onChange={(steps) => setDraft((current) => ({ ...current, steps }))} />
        <fieldset className="min-w-0">
          <legend style={{ ...BODY, fontWeight: 600 }}>Only on this update, if you choose</legend>
          <div className="mt-1 flex flex-col">
            {canShow.offerAmounts ? <Tick label="Show offer amounts" isOn={draft.extras.offerAmounts} onChange={setExtra("offerAmounts")} /> : <p className="py-2" style={MUTED}>Offer amounts can be shown once an offer has one.</p>}
            {canShow.netProceeds ? <Tick label="Show estimated net proceeds at the list price" isOn={draft.extras.netProceeds} onChange={setExtra("netProceeds")} /> : <p className="py-2" style={MUTED}>Net proceeds can be shown once the list price and every cost on the net sheet are entered.</p>}
          </div>
        </fieldset>
      </StepForm>
      <div>
        <h4 className="mb-3" style={{ ...TYPE.subTitle, color: COLORS.ink }}>How it will print</h4>
        <PaperSheet report={paperOf(update, extras)} />
      </div>
    </div>
  );
}
