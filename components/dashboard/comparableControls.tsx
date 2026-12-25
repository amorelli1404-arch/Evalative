"use client";

/** What a comparable listing can offer, the same in the table and in the rows that replace it on a narrow screen. */

import { useId, useState, type ReactNode } from "react";
import type { ComparableRow } from "../../lib/comparableRows";
import { PlaceIcon } from "./marketParts";
import { COLORS, TYPE } from "./theme";

/** Keeps a listing brought into view clear of the header and of the bar at the foot of a phone. */
export const LISTING_SCROLL_MARGIN = "calc(var(--ws-header-h) + 16px) 0 88px";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** "May 1, 2026". A date with no time is read as that calendar day, not shifted by the reader's time zone. */
export function formatListedDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: DATE_ONLY.test(value) ? "UTC" : undefined });
}

/** Counts the listing in the estimate. Put it inside the label that holds the listing, so the whole row can be pressed. */
export function IncludeBox({ row, onToggleIncluded }: { row: ComparableRow; onToggleIncluded: (id: string) => void }) {
  return (
    <input
      type="checkbox"
      className="mt-1 h-[18px] w-[18px] flex-none"
      checked={row.isIncluded !== false}
      onChange={() => onToggleIncluded(row.id)}
      aria-label={`Include ${row.address} in the estimate`}
      style={{ accentColor: COLORS.accent }}
    />
  );
}

interface MapButtonProps {
  address: string;
  /** Whether the listing is the one picked out on the map. Leave out where the button only brings the map into view. */
  isPressed?: boolean;
  onClick: () => void;
  className?: string;
}

/** The one control that finds a listing on the map, the same wherever listings are listed. */
export function MapButton({ address, isPressed, onClick, className = "" }: MapButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isPressed}
      aria-label={`Show ${address} on the map`}
      className={`ws-secondary no-print inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap px-3 ${className}`}
      style={{ ...TYPE.source, fontWeight: 500, ...(isPressed ? { color: COLORS.accent, borderColor: COLORS.accent } : {}) }}
    >
      {isPressed ? <span aria-hidden="true">✓</span> : <PlaceIcon />}
      Map
    </button>
  );
}

/** Finds the listing on the map beside it, or says why it is not there. */
function MapToggle({ row, isSelected, onSelect }: { row: ComparableRow; isSelected: boolean; onSelect: (id: string | null) => void }) {
  if (row.isOnMap === false) return <span className="block max-w-[150px]" style={{ ...TYPE.source, color: COLORS.inkMuted }}>Not on the map: no coordinates returned</span>;
  if (row.isOnMap !== true) return null;
  return <MapButton address={row.address} isPressed={isSelected} onClick={() => onSelect(isSelected ? null : row.id)} />;
}

interface ComparableActionsProps {
  row: ComparableRow;
  /** Why the listing is comparable, folded away until asked for. */
  note?: ReactNode;
  isSelected: boolean;
  onSelect?: (id: string | null) => void;
}

export function ComparableActions({ row, note, isSelected, onSelect }: ComparableActionsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const noteId = useId();
  if (!note && !onSelect) return null;
  return (
    <>
      <div className="no-print mt-1 flex items-center justify-between gap-3">
        {note && (
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            aria-expanded={isOpen}
            aria-controls={noteId}
            className="inline-flex min-h-[44px] items-center gap-1.5 text-left"
            style={{ ...TYPE.source, color: isOpen ? COLORS.ink : COLORS.inkMuted }}
          >
            <span aria-hidden="true">{isOpen ? "−" : "+"}</span>
            How it compares
          </button>
        )}
        {onSelect && <MapToggle row={row} isSelected={isSelected} onSelect={onSelect} />}
      </div>
      {/* Paper has nothing to press, so the reason is always printed. */}
      {note && <div id={noteId} className={isOpen ? "pb-1" : "hidden print:block"}>{note}</div>}
    </>
  );
}
