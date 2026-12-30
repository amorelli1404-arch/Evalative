"use client";

/** components/dashboard/performance/AmongSales.tsx: the agency's own closed listings among the sales of its imported files, as counts per area. Never called market share. */

import { useMemo } from "react";
import { ownAmongSales, type OwnInArea, type ResultsBook } from "../../../lib/agencyResults";
import type { Period } from "../../../lib/profit/periods";
import { Card } from "../cards";
import { dayText } from "../listings/listingText";
import { FigureButton } from "../profit/parts";
import { COLORS, TYPE } from "../theme";
import { DataTable, SourceNote, TextAction, type DataTableColumn } from "../ui";
import { WithRecords, type OpenFigure, type RecordLinks } from "./BehindRecords";
import { countText, some } from "./performanceText";

function columnsOf(period: Period, open: OpenFigure): DataTableColumn<OwnInArea>[] {
  return [
    { key: "area", label: "Area", isRowHeader: true, minWidth: 140, cell: ({ area }) => area },
    {
      key: "own", label: "Your closed listings", isNumeric: true, color: COLORS.ink,
      cell: (row) => {
        const text = `${countText(row.counted.length)} of ${some(row.sales, "sale", "sales")}`;
        return row.counted.length === 0 ? text : <FigureButton label={`Your closed listings in ${row.area}, ${period.title}: ${text}. Show them`} onOpen={() => open({ title: `Your closed listings in ${row.area}, ${period.title}`, dayLabel: "Closed", figure: row })}>{text}</FigureButton>;
      },
    },
    { key: "days", label: "Sold between", cell: ({ from, to }) => (from === to ? dayText(from) : `${dayText(from)} to ${dayText(to)}`) },
    { key: "source", label: "File", cell: ({ sources }) => (sources.length === 0 ? "Not named" : sources.join(", ")) },
  ];
}

interface AmongSalesProps {
  book: ResultsBook;
  period: Period;
  links: RecordLinks;
  onOpenMarket: () => void;
}

export default function AmongSales({ book, period, links, onOpenMarket }: AmongSalesProps) {
  const { areas, missing } = useMemo(() => ownAmongSales(book, period), [book, period]);
  return (
    <WithRecords links={links}>
      {(open) => (
        <Card headingLevel={3} titleId="performance-files" title="Your closed listings among the sales in your imported files" description={`Homes that sold in ${period.title}, by area as your files name it.`} action={<TextAction className="no-print min-h-[44px]" onClick={onOpenMarket}>Open Market</TextAction>}>
          <div className="flex flex-col gap-4">
            {areas.length === 0
              ? <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>{book.sales.length === 0 ? "No sold homes imported yet. Import them under Market to see your own closings among them." : `Your files have no sale from ${period.title}.`}</p>
              : <DataTable caption={`Your closed listings among imported sales, ${period.title}`} columns={columnsOf(period, open)} rows={areas} rowKey={({ area }) => area} mobile="stack" isLong />}
            {areas.length > 0 && missing.length > 0 && (
              <p style={{ ...TYPE.body, color: COLORS.ink }}>
                <FigureButton label={`${some(missing.length, "listing", "listings")} you closed in no file. Show them`} onOpen={() => open({ title: `Closed by you and in no file, ${period.title}`, dayLabel: "Closed", figure: { counted: missing, leftOut: [] } })}>{some(missing.length, "listing", "listings")} you closed {missing.length === 1 ? "is" : "are"} in none of your files</FigureButton>
              </p>
            )}
            <SourceNote>This is not market share. The files do not name the listing office, and they may not hold every sale. A listing is matched by its address and a closing day within a week of the file&apos;s.</SourceNote>
          </div>
        </Card>
      )}
    </WithRecords>
  );
}
