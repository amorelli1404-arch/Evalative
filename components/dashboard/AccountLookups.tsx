"use client";

/**
 * components/dashboard/AccountLookups.tsx
 *
 * When each saved property was last looked up, for the tables that show many
 * at once: a date in every row, and one source line with the oldest.
 */

import { useMemo } from "react";
import { lookedUpOn, oldestDate } from "../../lib/lookups";
import { SourceLine } from "./states";
import { COLORS, TYPE } from "./theme";
import { usePropertiesSource } from "./usePropertyData";

export interface LookupDates {
  dateOf: (propertyId: string) => string | null;
  oldest: string | null;
}

export function useLookupDates(): LookupDates {
  const { liveProperties } = usePropertiesSource();
  return useMemo(() => {
    const dates = new Map((liveProperties ?? []).map((property) => [property.id, property.last_synced_at ?? null]));
    return { dateOf: (id) => dates.get(id) ?? null, oldest: oldestDate(Array.from(dates.values())) };
  }, [liveProperties]);
}

/** Under a property's address in a table. */
export function LookupDate({ date }: { date: string | null }) {
  return <span className="block" style={{ ...TYPE.source, fontWeight: 400, color: COLORS.inkMuted }}>{date === null ? "Lookup date not known" : `Last ${lookedUpOn(date)}`}</span>;
}

/** Nothing while no lookup has come back: there is no figure to give a source for. */
export function AccountSourceLine({ oldest, className }: { oldest: string | null; className?: string }) {
  if (oldest === null) return null;
  return (
    <SourceLine
      className={className}
      source="RentCast value and rent estimates"
      asOf={oldest}
      limitation="That is the oldest lookup here, and each row has its own date. A rent estimate can be from an earlier lookup than the value"
    />
  );
}
