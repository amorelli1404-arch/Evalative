"use client";

/**
 * components/dashboard/listings/HomeHistory.tsx
 *
 * What the agency's own records say happened to this home before
 * (lib/homeHistory.ts), the newest first, each line with its source. For the
 * agency only: it can name another broker's listing, so it is not printed.
 */

import { useMemo } from "react";
import { NO_HISTORY, homeHistory, type HomeEvent } from "../../../lib/homeHistory";
import type { Listing } from "../../../lib/listings";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { Card } from "../cards";
import { COLORS, TYPE } from "../theme";
import { useShowMore } from "../ui";
import { dayText } from "./listingText";

const BODY = { ...TYPE.body, color: COLORS.ink } as const;
const QUIET = { ...TYPE.body, color: COLORS.inkMuted } as const;

function EventRow({ event: { on, what, detail, source, isPossibleMatch } }: { event: HomeEvent }) {
  return (
    <li className="grid gap-x-6 gap-y-0.5 py-3 md:grid-cols-[150px_minmax(0,1fr)]" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <p className="tabular-nums" style={QUIET}>{on === null ? "Day not known" : dayText(on)}</p>
      <div className="min-w-0 break-words">
        <p style={BODY}><span style={{ fontWeight: 600 }}>{what}</span>{isPossibleMatch && <span style={{ color: COLORS.ochre }}>. May be this home</span>}</p>
        {detail !== "" && <p style={BODY}>{detail.charAt(0).toUpperCase()}{detail.slice(1)}</p>}
        <p style={QUIET}>Source: {source}</p>
      </div>
    </li>
  );
}

interface HomeHistoryProps {
  listing: Listing;
  /** The listing's property. Without it there is no address to look for, and the listing page says so already. */
  record: PropertyRecord | null;
}

export default function HomeHistory({ listing, record }: HomeHistoryProps) {
  const { listings, clients, marketRecords, isSample } = useAgency();
  const { recordOf } = useAgencyProperties();
  const events = useMemo(
    () => (record === null ? [] : homeHistory(record, { marketRecords, listings, clients, recordOf, exceptListingId: listing.id })),
    [record, marketRecords, listings, clients, recordOf, listing.id],
  );
  const { shown, more } = useShowMore(events);
  if (record === null) return null;
  const hasPossible = events.some(({ isPossibleMatch }) => isPossibleMatch);
  return (
    <div className="no-print">
      <Card title="Home history" titleId="home-history-title" tag={isSample ? "Sample data" : undefined} description="From the files you imported and your agency's own records. For your agency only.">
        {events.length === 0 ? <p style={QUIET}>{NO_HISTORY}</p> : (
          <>
            <ol>{shown.map((event) => <EventRow key={event.id} event={event} />)}</ol>
            {more}
            <p className="mt-3" style={QUIET}>{hasPossible ? "A file names a home by its address only, so a match may be this home. " : ""}This is not a full listing history.</p>
          </>
        )}
      </Card>
    </div>
  );
}
