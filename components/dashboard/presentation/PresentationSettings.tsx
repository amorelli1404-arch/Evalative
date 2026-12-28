"use client";

/**
 * components/dashboard/presentation/PresentationSettings.tsx
 *
 * Beside the paper: which listing it is for, the print button, whether the
 * agent calls it a draft or ready, and what is still missing from it.
 */

import { useEffect, useId, useRef, useState } from "react";
import { localDay } from "../../../lib/followUps";
import { updateListing, type Listing } from "../../../lib/listings";
import { useAgency } from "../agency/AgencyProvider";
import { SecondaryButton } from "../cards";
import styles from "../reportStudio.module.css";
import { DataTag } from "../states";
import { COLORS, TYPE } from "../theme";
import { INPUT_STYLE, PrimaryButton, SourceNote, TextAction } from "../ui";

const NOT_KEPT = "This browser refused to keep the change, so nothing was saved. Its storage may be full or blocked.";
const RULE = `1px solid ${COLORS.hairline}`;

type PresentationStatus = Exclude<Listing["presentation"], "none">;
const STATUSES: readonly { key: PresentationStatus; label: string }[] = [{ key: "draft", label: "Draft" }, { key: "ready", label: "Ready" }];

export interface ListingOption {
  id: string;
  label: string;
}

export function ListingSelect({ options, value, onChange }: { options: readonly ListingOption[]; value: string; onChange: (id: string) => void }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block mb-1.5" style={{ ...TYPE.fieldLabel, fontSize: "1rem", color: COLORS.ink }}>Listing</label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className="ws-input w-full h-11 px-3 border" style={{ ...INPUT_STYLE, ...TYPE.body }}>
        {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
      </select>
    </div>
  );
}

/** Draft or ready, saved on the listing. Opening the page changes nothing: a presentation is started with its own button. */
function StatusControl({ listing }: { listing: Listing }) {
  const { updateListings, setChosenListingId } = useAgency();
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const labelId = useId();
  const draftRef = useRef<HTMLButtonElement>(null);
  const hasStarted = useRef(false);

  // The start button is gone once it is pressed; the keyboard's place moves to the choice that replaced it.
  useEffect(() => {
    if (!hasStarted.current || listing.presentation === "none") return;
    hasStarted.current = false;
    draftRef.current?.focus();
  }, [listing.presentation]);

  const save = (presentation: PresentationStatus): boolean => {
    // Which listing opens by itself depends on the status, so this one is kept open.
    setChosenListingId(listing.id);
    const isKept = updateListings((list) => updateListing(list, listing.id, { presentation, presentationOn: listing.presentation === "none" ? localDay(new Date()) : listing.presentationOn }, new Date()));
    setMessage(isKept ? { text: presentation === "ready" ? "Marked as ready." : "Saved as a draft.", isError: false } : { text: NOT_KEPT, isError: true });
    return isKept;
  };

  return (
    <div>
      <p id={labelId} className="mb-2" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>Status{listing.presentation === "none" && ": not started"}</p>
      {listing.presentation === "none" ? (
        <SecondaryButton size="md" onClick={() => { hasStarted.current = save("draft"); }}>Start this presentation</SecondaryButton>
      ) : (
        <div role="group" aria-labelledby={labelId} className="grid grid-cols-2 gap-2">
          {STATUSES.map(({ key, label }) => {
            const isOn = listing.presentation === key;
            return (
              <button
                key={key}
                ref={key === "draft" ? draftRef : undefined}
                type="button"
                aria-pressed={isOn}
                onClick={() => { if (!isOn) save(key); }}
                className="ws-quick min-h-[44px] px-3"
                style={{ ...TYPE.body, fontWeight: isOn ? 600 : 400, color: COLORS.ink, border: `1px solid ${isOn ? COLORS.accent : COLORS.inkFaint}`, backgroundColor: isOn ? COLORS.accentSoft : undefined, borderRadius: "var(--ws-radius)" }}
              >
                {isOn && <span aria-hidden="true">✓ </span>}{label}
              </button>
            );
          })}
        </div>
      )}
      <p role={message?.isError ? "alert" : "status"} className={message ? "mt-2" : ""} style={{ ...TYPE.caption, color: message?.isError ? COLORS.clay : COLORS.inkMuted }}>{message?.text}</p>
    </div>
  );
}

function Gaps({ gaps, onOpenListing }: { gaps: readonly string[]; onOpenListing: () => void }) {
  return (
    <div className="mt-5 pt-5" style={{ borderTop: RULE }}>
      <h3 className="mb-1" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{gaps.length === 0 ? "Nothing is missing" : "Still missing"}</h3>
      {gaps.length > 0 && <ul className="list-disc pl-5" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{gaps.map((gap) => <li key={gap}>{gap}</li>)}</ul>}
      <TextAction className="mt-2" onClick={onOpenListing}>{gaps.length === 0 ? "Change prices, costs or comparables" : "Add it on the listing"}</TextAction>
    </div>
  );
}

interface PresentationSettingsProps {
  listing: Listing;
  options: readonly ListingOption[];
  onChoose: (id: string) => void;
  /** Null while the comparables are still loading: what is missing is not known yet. */
  gaps: readonly string[] | null;
  isSample: boolean;
  /** Why printing has to wait, or null. */
  waitingFor: string | null;
  onPrint: () => void;
  onOpenListing: () => void;
}

export default function PresentationSettings({ listing, options, onChoose, gaps, isSample, waitingFor, onPrint, onOpenListing }: PresentationSettingsProps) {
  return (
    <aside aria-label="Presentation settings" className={`ws-panel no-print p-4 md:p-5 ${styles.settings}`}>
      {isSample && <p className="mb-3"><DataTag kind="Sample data" /></p>}
      <ListingSelect options={options} value={listing.id} onChange={onChoose} />
      <div className="mt-4 grid"><PrimaryButton onClick={onPrint} disabled={waitingFor !== null}>Print or save as PDF</PrimaryButton></div>
      <div role="status" className="mt-2">
        <SourceNote>{waitingFor ?? "Opens your browser's print dialog. Choose \"Save as PDF\" there to keep a file."}</SourceNote>
      </div>
      <div className={styles.groups}>
        <div className="mt-5 pt-5" style={{ borderTop: RULE }}><StatusControl key={listing.id} listing={listing} /></div>
        {gaps !== null && <Gaps gaps={gaps} onOpenListing={onOpenListing} />}
        <p className="mt-5 pt-5" style={{ ...TYPE.caption, color: COLORS.inkMuted, borderTop: RULE }}>Listing notes, tasks and client contact details are never printed.</p>
      </div>
    </aside>
  );
}
