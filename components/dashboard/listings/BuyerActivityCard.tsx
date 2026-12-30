"use client";

/**
 * components/dashboard/listings/BuyerActivityCard.tsx
 *
 * What buyers do about a listing: inquiries, showings and offers, entered by
 * the agent, counted for the last 7 days and since the home was listed. A week
 * without an entry reads "Nothing recorded" until the agent confirms that it
 * was quiet. Before the agreement is signed there is nothing to show.
 */

import { useEffect, useRef, useState } from "react";
import { ACTIVITY_KINDS, ACTIVITY_KIND_KEYS, ACTIVITY_PLURALS, WEEK_DAYS, type BuyerActivity } from "../../../lib/buyerActivity";
import { isBeforeSigning, isOpenListing, type Listing } from "../../../lib/listings";
import { countText, countsSinceListed, recordedCounts, totalOf, weekUpTo } from "../../../lib/recordedActivity";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { Card, Notice, SecondaryButton, StatGrid, StatTile } from "../cards";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { draftKey, useDraftShelf } from "../useKeptDraft";
import ActivityForm, { draftOf, newActivity, type ActivityDraft } from "./ActivityForm";
import ActivityRows from "./ActivityRows";
import { withoutActivity } from "./activityChange";
import LeadInquiries from "./LeadInquiries";
import { dayText } from "./listingText";
import StageDay from "./StageDay";
import { dayProblem, stageChange } from "./stageDays";
import type { PatchListing } from "./useListingDesk";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;
const MUTED = { ...TYPE.body, color: COLORS.inkMuted } as const;

export interface BuyerActivityCardProps {
  listing: Listing;
  /** YYYY-MM-DD */
  today: string;
  onPatch: PatchListing;
}

/** A showing asked for on another card, with its buyer. A new object for every press. */
export interface ShowingRequest {
  clientId: string;
}

function Counts({ listing, today }: Pick<BuyerActivityCardProps, "listing" | "today">) {
  const week = recordedCounts(listing, weekUpTo(today));
  const sinceListed = countsSinceListed(listing, today);
  return (
    <>
      <StatGrid label={`Inquiries, showings and offers in the last ${WEEK_DAYS} days`} minWidth={150}>
        {ACTIVITY_KIND_KEYS.map((kind) => (
          <StatTile key={kind} label={`${ACTIVITY_PLURALS[kind]}, last ${WEEK_DAYS} days`} detail={listing.listedOn === null ? undefined : `Since listed: ${countText(sinceListed, kind)}`}>{countText(week, kind)}</StatTile>
        ))}
      </StatGrid>
      {listing.listedOn === null && <p style={MUTED}>Enter the day it went on the market under Edit details to count since then too.</p>}
    </>
  );
}

/** Only for a home that is for sale: nobody asks for showings before. */
function QuietWeek({ listing, today, onPatch, onProblem }: BuyerActivityCardProps & { onProblem: (problem: string | null) => void }) {
  const week = recordedCounts(listing, weekUpTo(today));
  const rootRef = useRef<HTMLDivElement>(null);
  if (listing.stage !== "active" || (week !== null && totalOf(week) > 0)) return null;
  const mark = (quietOn: string | undefined, message: string) => {
    const problem = onPatch(() => ({ quietOn }), message);
    onProblem(problem);
    if (problem === null) window.requestAnimationFrame(() => rootRef.current?.querySelector("button")?.focus());
  };
  return (
    <div ref={rootRef} className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {week === null ? (
        <>
          <p style={BODY}>Nothing is recorded for the last {WEEK_DAYS} days. Was it quiet?</p>
          <SecondaryButton size="md" onClick={() => mark(today, "A quiet week was confirmed.")}>No inquiries, showings or offers this week</SecondaryButton>
        </>
      ) : (
        <>
          <p style={BODY}>You confirmed a quiet week up to {dayText(listing.quietOn ?? today)}.</p>
          <TextAction className="min-h-[44px] text-[16px]" onClick={() => mark(undefined, "The quiet week was taken back.")}>Undo</TextAction>
        </>
      )}
    </div>
  );
}

/** An accepted offer on a listing that is still active: the stage is one step behind. */
function AcceptedOffer({ listing, listings, today, onPatch, onSaved }: BuyerActivityCardProps & { listings: readonly Listing[]; onSaved: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>(undefined);
  const rootRef = useRef<HTMLDivElement>(null);
  if (listing.stage !== "active" || !(listing.activity ?? []).some(({ status }) => status === "accepted")) return null;
  /** The button that was pressed is gone either way, so the focus goes to what took its place. */
  const show = (isShown: boolean) => {
    setIsOpen(isShown);
    window.requestAnimationFrame(() => rootRef.current?.querySelector<HTMLElement>(isShown ? "input" : "button")?.focus());
  };
  const save = (isKnown: boolean): boolean => {
    const wrong = isKnown ? dayProblem(listings, listing, "under_contract", day, today) : undefined;
    const problem = wrong ?? onPatch((current) => stageChange(current, "under_contract", isKnown ? day : null), "Stage changed to Under contract.") ?? undefined;
    setError(problem);
    if (problem === undefined) onSaved();
    return problem === undefined;
  };
  return (
    <div ref={rootRef}>
      <Notice title="An offer is accepted. Is the home under contract?" actions={isOpen ? undefined : <SecondaryButton size="md" onClick={() => show(true)}>Move to Under contract</SecondaryButton>}>
        {isOpen
          ? <div className="mt-3"><StageDay label="Under contract since" day={day} onDay={setDay} max={today} error={error} saveLabel="Save as under contract" onSave={save} onCancel={() => show(false)} /></div>
          : <p>The stage is still Active. If the sale fell through, change the status of the offer instead.</p>}
      </Notice>
    </div>
  );
}

export default function BuyerActivityCard({ listing, today, onPatch, showing, onShowingTaken }: BuyerActivityCardProps & { showing: ShowingRequest | null; onShowingTaken: () => void }) {
  const { clients, listings } = useAgency();
  const { recordOf } = useAgencyProperties();
  const shelf = useDraftShelf();
  const draftName = draftKey("activity", listing.id);
  // Open again where something was typed and not saved.
  const [start, setStart] = useState<ActivityDraft | null>(() => shelf.read<ActivityDraft>(draftName)?.draft ?? null);
  const [problem, setProblem] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  // What is being typed already is not taken away for it: the form comes into view as it is.
  useEffect(() => {
    if (showing === null) return;
    setStart((current) => current ?? { ...newActivity("showing", today), clientId: showing.clientId });
    window.requestAnimationFrame(() => {
      rootRef.current?.scrollIntoView({ block: "start" });
      rootRef.current?.querySelector<HTMLElement>("form input, form select, form textarea, form button")?.focus({ preventScroll: true });
    });
    // Asked for once: this card comes back after Edit details, and must not open the form again.
    onShowingTaken();
  }, [showing, today, onShowingTaken]);
  const activity = listing.activity ?? [];
  const record = recordOf(listing.propertyId);
  if (isBeforeSigning(listing) && activity.length === 0) return null;

  /** The buttons that open the form, or the form where one is open. */
  const focusFirst = () => window.requestAnimationFrame(() => rootRef.current?.querySelector<HTMLElement>("[data-add] button, form input")?.focus());
  const close = () => {
    setStart(null);
    focusFirst();
  };
  const remove = (entry: BuyerActivity) => {
    const wrong = onPatch((current) => withoutActivity(current, entry.id), `The ${ACTIVITY_KINDS[entry.kind].toLowerCase()} was removed.`);
    setProblem(wrong);
    if (wrong === null) focusFirst();
  };

  return (
    <div ref={rootRef}>
      <Card title="Buyer activity" titleId="buyer-activity-title" description="Inquiries, showings and offers your agency recorded for this listing.">
        <div className="flex flex-col gap-5">
          <Counts listing={listing} today={today} />
          <AcceptedOffer listing={listing} listings={listings} today={today} onPatch={onPatch} onSaved={focusFirst} />
          {start === null ? (
            <div className="no-print flex flex-col gap-4">
              <QuietWeek listing={listing} today={today} onPatch={onPatch} onProblem={setProblem} />
              <div data-add className="flex flex-wrap gap-3">
                {ACTIVITY_KIND_KEYS.map((kind) => <SecondaryButton key={kind} size="md" onClick={() => setStart(newActivity(kind, today))}>Add {kind === "showing" ? "a" : "an"} {ACTIVITY_KINDS[kind].toLowerCase()}</SecondaryButton>)}
              </div>
              {record !== null && isOpenListing(listing) && <LeadInquiries listing={listing} home={record} clients={clients} onPatch={onPatch} onProblem={setProblem} onAdded={focusFirst} />}
            </div>
          ) : (
            <section aria-label={start.id === null ? `Add ${start.kind}` : `Change ${start.kind}`} className="no-print p-4" style={{ border: `1px solid ${COLORS.lineStrong}`, borderRadius: "var(--ws-radius)" }}>
              <h4 className="mb-4" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{start.id === null ? "New" : "Change the"} {ACTIVITY_KINDS[start.kind].toLowerCase()}</h4>
              <ActivityForm key={start.id ?? start.kind} draftName={draftName} listing={listing} clients={clients} start={start} today={today} onPatch={onPatch} onClose={close} />
            </section>
          )}
          {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
          <ActivityRows activity={activity} clients={clients} today={today} isLocked={start !== null} onEdit={(entry) => setStart(draftOf(entry))} onRemove={remove} />
        </div>
      </Card>
    </div>
  );
}
