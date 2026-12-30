"use client";

/**
 * components/dashboard/performance/DatesToFill.tsx
 *
 * The listings that miss a day or a price a figure needs. It comes first on
 * the page: every one that is filled in makes the figures below it truer.
 */

import { useState } from "react";
import type { ResultRecord, ToFill } from "../../../lib/agencyResults";
import { LISTING_STAGES } from "../../../lib/listings";
import { Card, SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import { TextAction, useShowMore } from "../ui";
import { NO_TITLE } from "./BehindRecords";
import { countText, listingsText } from "./performanceText";

const FIRST_SHOWN = 5;

export default function DatesToFill({ items, onOpen }: { items: readonly ToFill[]; onOpen: (record: ResultRecord) => void }) {
  const [isAll, setIsAll] = useState(false);
  const { shown, more } = useShowMore(items);
  if (items.length === 0) return null;
  const uncounted = items.filter(({ isUncounted }) => isUncounted).length;
  const about = uncounted === 0 ? "They are missing from some of the figures below." : `${listingsText(uncounted)} ${uncounted === 1 ? "is" : "are"} in no period until this is put right.`;
  return (
    <Card headingLevel={3} titleId="performance-dates" title={`Dates to fill in: ${countText(items.length)}`} description={`Listings without a day or a price that these figures need. ${about} Leave a day blank when you do not know it.`}>
      <ul>
        {(isAll ? shown : items.slice(0, FIRST_SHOWN)).map(({ record, stage, gaps, isUncounted }) => (
          <li key={record.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <div className="min-w-0 flex-1 basis-64">
              <p className="break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{record.title ?? NO_TITLE}</p>
              <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>{LISTING_STAGES[stage]}{record.agent !== "" && `, ${record.agent}`}{isUncounted && ". Not counted in any period"}</p>
              <p style={{ ...TYPE.body, color: COLORS.ink }}>{gaps.join(". ")}.</p>
            </div>
            <SecondaryButton size="md" ariaLabel={`Open the listing of ${record.title ?? NO_TITLE}`} onClick={() => onOpen(record)}>Open listing</SecondaryButton>
          </li>
        ))}
      </ul>
      {isAll ? more : items.length > FIRST_SHOWN && <TextAction className="min-h-[44px]" onClick={() => setIsAll(true)}>Show all {countText(items.length)}</TextAction>}
    </Card>
  );
}
