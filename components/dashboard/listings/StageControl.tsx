"use client";

/**
 * components/dashboard/listings/StageControl.tsx
 *
 * Moves a listing along the pipeline in place. Each stage asks for the day it
 * was reached, because the days on market and every later figure are counted
 * from those days; Closed also asks what the home sold for. A listing that
 * ended without a sale is marked as that instead (EndListing.tsx).
 */

import { useRef, useState } from "react";
import { LISTING_STAGES, LISTING_STAGE_KEYS, isEndedUnsold, isOpenListing, listingErrors, stageText, type Listing, type ListingStage } from "../../../lib/listings";
import { SelectField, TextField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";
import EndListing from "./EndListing";
import { PRICE_RULE, amountText, readRuled } from "./fields";
import { dayText } from "./listingText";
import StageDay from "./StageDay";
import { asksForDay, canBeAhead, dayLabel, dayProblem, knownDay, stageChange } from "./stageDays";
import type { PatchListing } from "./useListingDesk";

/** The first stage is the choice without a value, as SelectField has one. */
export const STAGE_OPTIONS = LISTING_STAGE_KEYS.filter((key) => key !== "lead").map((value) => ({ value, label: LISTING_STAGES[value] }));

/** An ended listing is at Closed without having sold, so that is a choice of its own while it is. */
const ENDED = "ended";
const optionsFor = (listing: Listing) => (isEndedUnsold(listing) ? [...STAGE_OPTIONS, { value: ENDED, label: stageText(listing) }] : STAGE_OPTIONS);

const DAY_HINT: Partial<Record<ListingStage, string>> = {
  appointment: "The day you meet the owner.",
  active: "Days on market are counted from this date.",
  closed: "If the home did not sell, press Cancel and choose \"It ended without a sale\".",
};

interface StageControlProps {
  listing: Listing;
  listings: readonly Listing[];
  today: string;
  onPatch: PatchListing;
}

export default function StageControl({ listing, listings, today, onPatch }: StageControlProps) {
  const [asked, setAsked] = useState<ListingStage | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [soldText, setSoldText] = useState("");
  const [stageProblem, setStageProblem] = useState<string | undefined>(undefined);
  const [problems, setProblems] = useState<{ day?: string; sold?: string }>({});
  const rootRef = useRef<HTMLDivElement>(null);

  /** Only opening a closed listing again can clash with another one for the property. */
  const clashOf = (stage: ListingStage) => (isOpenListing(listing) ? undefined : listingErrors(listings, { ...listing, stage }, listing.id, today).propertyId);

  const choose = (value: string) => {
    setProblems({});
    setAsked(null);
    setStageProblem(undefined);
    if (value === ENDED) return;
    const stage = (value || "lead") as ListingStage;
    // Back at the stage it has: whatever was being asked is no longer wanted.
    if (stage === listing.stage && !isEndedUnsold(listing)) return;
    const clash = clashOf(stage);
    if (clash !== undefined) {
      setStageProblem(clash);
      return;
    }
    if (asksForDay(listing, stage, today)) {
      setDay(knownDay(listing, stage, today));
      setSoldText(amountText(listing.soldPrice ?? null));
      setAsked(stage);
      return;
    }
    setStageProblem(onPatch((current) => stageChange(current, stage), `Stage changed to ${LISTING_STAGES[stage]}.`) ?? undefined);
  };

  /** The buttons go with the question, so the focus returns to the stage. */
  const close = () => {
    setAsked(null);
    rootRef.current?.querySelector("select")?.focus();
  };

  const save = (stage: ListingStage) => (isKnown: boolean): boolean => {
    const sold = readRuled(stage === "closed" ? soldText : "", PRICE_RULE);
    const found = { day: isKnown ? dayProblem(listings, listing, stage, day, today) : undefined, sold: "error" in sold ? sold.error : undefined };
    if (found.day !== undefined || "error" in sold) {
      setProblems(found);
      return false;
    }
    const problem = onPatch((current) => ({ ...stageChange(current, stage, isKnown ? day : null), ...(stage === "closed" && { soldPrice: sold.value ?? undefined }) }), `Stage changed to ${LISTING_STAGES[stage]}.`);
    setProblems({ day: problem ?? undefined });
    if (problem === null) close();
    return problem === null;
  };

  const now = isEndedUnsold(listing) ? ENDED : listing.stage;
  const shown = asked ?? now;
  return (
    <div ref={rootRef} className="no-print flex flex-wrap items-start gap-x-4 gap-y-4">
      <div className="w-full sm:w-72">
        <SelectField label="Stage" value={shown === "lead" ? "" : shown} onChange={choose} options={optionsFor(listing)} emptyLabel={LISTING_STAGES.lead} error={stageProblem} hint={listing.endedOn === undefined || asked !== null ? undefined : `Ended on ${dayText(listing.endedOn)}.`} />
      </div>
      <p role="status" className="sr-only">{asked === null ? "" : `Enter the day in the next field, then save. The stage is still ${stageText(listing)}.`}</p>
      {asked !== null && (
        <>
          <StageDay
            key={asked} label={dayLabel(asked)} hint={DAY_HINT[asked]} day={day} onDay={setDay} max={canBeAhead(asked) ? undefined : today} error={problems.day}
            saveLabel={`Save as ${LISTING_STAGES[asked].toLowerCase()}`} onSave={save(asked)} onCancel={close}
            after={asked === "closed" ? <TextField label="Sold price ($, optional)" value={soldText} onChange={setSoldText} inputMode="decimal" error={problems.sold} hint="What the home sold for." /> : undefined}
          />
          <p className="w-full" style={{ ...TYPE.body, color: COLORS.inkMuted }}>The stage is still {stageText(listing)} until you save.</p>
        </>
      )}
      {asked === null && <EndListing listing={listing} listings={listings} today={today} onPatch={onPatch} />}
    </div>
  );
}
