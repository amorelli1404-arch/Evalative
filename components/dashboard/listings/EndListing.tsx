"use client";

/**
 * components/dashboard/listings/EndListing.tsx
 *
 * "It ended without a sale": how, and on which day. Without it a listing that
 * was lost would stay open or be removed, and the ones that sold would look
 * like all there were. Opening the listing again takes the ending away.
 */

import { useRef, useState } from "react";
import { LISTING_ENDINGS, LISTING_ENDING_KEYS, isEndedUnsold, type Listing, type ListingEnding } from "../../../lib/listings";
import { endingsHint, endingsOffered } from "../../../lib/listingEndings";
import { SelectField } from "../personal/fields";
import { TextAction } from "../ui";
import StageDay from "./StageDay";
import { dayProblem, endingChange } from "./stageDays";
import type { PatchListing } from "./useListingDesk";

interface EndListingProps {
  listing: Listing;
  listings: readonly Listing[];
  today: string;
  onPatch: PatchListing;
}

export default function EndListing({ listing, listings, today, onPatch }: EndListingProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [ending, setEnding] = useState<ListingEnding | "">("");
  const [day, setDay] = useState<string | null>(null);
  const [problems, setProblems] = useState<{ ending?: string; day?: string }>({});
  const rootRef = useRef<HTMLDivElement>(null);
  const offered = endingsOffered(listing, listing.endedAs);

  const open = () => {
    setEnding(listing.endedAs ?? "");
    setDay(listing.endedOn ?? null);
    setProblems({});
    setIsOpen(true);
    window.requestAnimationFrame(() => rootRef.current?.querySelector("select")?.focus());
  };
  const close = () => {
    setIsOpen(false);
    window.requestAnimationFrame(() => rootRef.current?.querySelector("button")?.focus());
  };
  const save = (isKnown: boolean): boolean => {
    // Checked like the day a sale closed: it has happened, and its year is a real one.
    const wrongDay = isKnown ? dayProblem(listings, listing, "closed", day, today) : undefined;
    if (ending === "" || wrongDay !== undefined) {
      setProblems({ ending: ending === "" ? "Choose how it ended." : undefined, day: wrongDay });
      return false;
    }
    const problem = onPatch(() => endingChange(ending, isKnown ? day : null), `The listing ended without a sale: ${LISTING_ENDINGS[ending].toLowerCase()}.`);
    setProblems({ day: problem ?? undefined });
    if (problem === null) close();
    return problem === null;
  };

  return (
    <div ref={rootRef} className="w-full min-w-0">
      {!isOpen ? <TextAction className="min-h-[44px] text-[16px]" onClick={open}>{isEndedUnsold(listing) ? "Change how it ended" : "It ended without a sale"}</TextAction> : (
        <StageDay
          label="Ended on" day={day} onDay={setDay} max={today} error={problems.day} saveLabel={isEndedUnsold(listing) ? "Save" : "End the listing"}
          hint="It moves to Closed and is never counted as sold."
          onSave={save} onCancel={close}
          before={<SelectField label="How it ended" value={ending} onChange={(value) => setEnding(LISTING_ENDING_KEYS.find((key) => key === value) ?? "")} options={offered} emptyLabel="Choose one" hint={endingsHint(offered)} error={problems.ending} />}
        />
      )}
    </div>
  );
}
