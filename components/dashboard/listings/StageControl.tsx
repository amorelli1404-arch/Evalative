"use client";

/**
 * components/dashboard/listings/StageControl.tsx
 *
 * Moves a listing along the pipeline in place. Going active asks since when
 * it is on the market, because the days on market are counted from there.
 */

import { useRef, useState } from "react";
import { LISTING_DATES, LISTING_STAGES, LISTING_STAGE_KEYS, isOpenListing, listingErrors, type Listing, type ListingStage } from "../../../lib/listings";
import { SecondaryButton } from "../cards";
import { SelectField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { DateField } from "./fields";
import type { PatchListing } from "./useListingDesk";

/** The first stage is the choice without a value, as SelectField has one. */
export const STAGE_OPTIONS = LISTING_STAGE_KEYS.filter((key) => key !== "lead").map((value) => ({ value, label: LISTING_STAGES[value] }));

interface StageControlProps {
  listing: Listing;
  listings: readonly Listing[];
  today: string;
  onPatch: PatchListing;
}

/** A listing that goes back on the market may start counting again, so a closed one is asked too. */
const needsDate = (listing: Listing, stage: ListingStage, today: string): boolean =>
  stage === "active" && (listing.listedOn === null || listing.listedOn > today || !isOpenListing(listing));

export default function StageControl({ listing, listings, today, onPatch }: StageControlProps) {
  const [isAskingDate, setIsAskingDate] = useState(false);
  const [listedOn, setListedOn] = useState<string | null>(listing.listedOn);
  const [stageProblem, setStageProblem] = useState<string | undefined>(undefined);
  const [dateProblem, setDateProblem] = useState<string | undefined>(undefined);

  const rootRef = useRef<HTMLDivElement>(null);

  /** Only opening a closed listing again can clash with another one for the property. */
  const clashOf = (stage: ListingStage) => (isOpenListing(listing) ? undefined : listingErrors(listings, { ...listing, stage }, listing.id, today).propertyId);

  const choose = (value: string) => {
    const stage = (value || "lead") as ListingStage;
    const clash = clashOf(stage);
    const isAsking = clash === undefined && needsDate(listing, stage, today);
    setDateProblem(undefined);
    setIsAskingDate(isAsking);
    setListedOn(listing.listedOn);
    if (clash !== undefined || isAsking) {
      setStageProblem(clash);
      return;
    }
    setStageProblem(onPatch(() => ({ stage }), `Stage changed to ${LISTING_STAGES[stage]}.`) ?? undefined);
  };

  /** The buttons go with the date, so the focus returns to the stage. */
  const closeDate = () => {
    setIsAskingDate(false);
    rootRef.current?.querySelector("select")?.focus();
  };

  const saveActive = () => {
    const wrong = listedOn === null ? "Enter the date it went on the market." : listingErrors(listings, { ...listing, stage: "active", listedOn }, listing.id, today).listedOn;
    const problem = wrong ?? onPatch(() => ({ stage: "active", listedOn }), "Stage changed to Active.");
    setDateProblem(problem ?? undefined);
    if (problem === null) closeDate();
    else window.requestAnimationFrame(() => rootRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  };

  const shown = isAskingDate ? "active" : listing.stage;
  return (
    <div ref={rootRef} className="no-print flex flex-wrap items-start gap-x-4 gap-y-4">
      <div className="w-full sm:w-56">
        <SelectField label="Stage" value={shown === "lead" ? "" : shown} onChange={choose} options={STAGE_OPTIONS} emptyLabel={LISTING_STAGES.lead} error={stageProblem} />
      </div>
      <p role="status" className="sr-only">{isAskingDate ? "Enter the date it went on the market in the next field, then save." : ""}</p>
      {isAskingDate && (
        <div className="w-full sm:w-auto min-w-0">
          <div className="sm:w-64"><DateField label={LISTING_DATES.listedOn} value={listedOn} onChange={setListedOn} max={today} error={dateProblem} hint="Days on market are counted from this date." /></div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <SecondaryButton size="md" onClick={saveActive}>Save as active</SecondaryButton>
            <TextAction className="min-h-[44px]" onClick={closeDate}>Cancel</TextAction>
          </div>
        </div>
      )}
      {isAskingDate && <p className="w-full" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>The stage is still {LISTING_STAGES[listing.stage]} until you save.</p>}
    </div>
  );
}
