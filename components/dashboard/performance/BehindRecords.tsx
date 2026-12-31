"use client";

/**
 * components/dashboard/performance/BehindRecords.tsx
 *
 * The listings and valuations a figure is made of, and those it leaves out
 * with the reason. Each opens its own page, where a missing day or price is
 * filled in. Agent profit does the same for its deals (profit/BehindFigures.tsx).
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { CountedRecord, Figure, LeftOutRecord, ResultRecord } from "../../../lib/agencyResults";
import { Card, SecondaryButton } from "../cards";
import { dayText } from "../listings/listingText";
import { COLORS, TYPE } from "../theme";
import { DataTable, TextAction, useShowMore, type DataTableColumn } from "../ui";
import { countText, valueText, type Unit } from "./performanceText";

/** A figure somebody opened. */
export interface Opened {
  title: string;
  /** What the day beside each record is. */
  dayLabel: string;
  figure: Figure;
  unit?: Unit;
  /** What the value of each record is; with `unit`. */
  valueLabel?: string;
}

/** Where the records lead. */
export interface RecordLinks {
  openRecord: (record: ResultRecord) => void;
  openClient: (clientId: string) => void;
  /** Null for a client who is not on hand. */
  clientName: (clientId: string) => string | null;
}

export const NO_TITLE = "Property not available";
const KIND_NAMES = { listing: "listing", valuation: "valuation" } as const;

function OpenButton({ record, onOpen }: { record: ResultRecord; onOpen: (record: ResultRecord) => void }) {
  const kind = KIND_NAMES[record.kind];
  return <SecondaryButton size="md" ariaLabel={`Open the ${kind} of ${record.title ?? NO_TITLE}`} onClick={() => onOpen(record)}>Open {kind}</SecondaryButton>;
}

function columnsOf({ dayLabel, unit, valueLabel = "Figure", figure: { counted } }: Opened, { openRecord, openClient, clientName }: RecordLinks): DataTableColumn<CountedRecord>[] {
  const isDated = counted.some(({ on }) => on !== null);
  const hasNotes = counted.some(({ note }) => note !== undefined);
  return [
    {
      key: "home", label: "Property", isRowHeader: true, minWidth: 200,
      cell: ({ record }) => <span className="block min-w-0 break-words">{record.title ?? NO_TITLE}<span className="block" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{record.agent === "" ? "No agent named" : record.agent}</span></span>,
    },
    {
      key: "client", label: "Client",
      cell: ({ record: { clientId } }) => {
        const name = clientId === null ? null : clientName(clientId);
        return clientId === null || name === null ? (clientId === null ? "No client" : "Not in your list") : <TextAction className="min-h-[44px] text-left" onClick={() => openClient(clientId)}>{name}</TextAction>;
      },
    },
    ...(isDated ? [{ key: "on", label: dayLabel, cell: ({ on }: CountedRecord) => (on === null ? "No day" : dayText(on)) }] : []),
    ...(unit === undefined ? [] : [{ key: "value", label: valueLabel, isNumeric: true, color: COLORS.ink, cell: ({ value }: CountedRecord) => (value === undefined ? "Not known" : valueText(value, unit)) }]),
    ...(hasNotes ? [{ key: "note", label: "How it counts", minWidth: 200, cell: ({ note }: CountedRecord) => note ?? "" }] : []),
    { key: "open", label: "Open", cell: ({ record }) => <OpenButton record={record} onOpen={openRecord} /> },
  ];
}

function LeftOut({ records, onOpen }: { records: readonly LeftOutRecord[]; onOpen: (record: ResultRecord) => void }) {
  const { shown, more } = useShowMore(records);
  if (records.length === 0) return null;
  return (
    <div>
      <p style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>Not counted: {countText(records.length)}</p>
      <ul>
        {shown.map(({ record, reason }) => (
          <li key={`${record.kind} ${record.id}`} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2">
            <p className="min-w-0 flex-1 basis-64 break-words" style={{ ...TYPE.body, color: COLORS.inkMuted }}><span style={{ color: COLORS.ink }}>{record.title ?? NO_TITLE}</span>. {reason}.</p>
            <OpenButton record={record} onOpen={onOpen} />
          </li>
        ))}
      </ul>
      {more}
    </div>
  );
}

interface BehindRecordsProps {
  opened: Opened;
  links: RecordLinks;
  onClose: () => void;
}

export default function BehindRecords({ opened, links, onClose }: BehindRecordsProps) {
  const { title, figure: { counted, leftOut } } = opened;
  const titleRef = useRef<HTMLSpanElement>(null);
  // The button that opened it can be further up or down the page.
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
    titleRef.current?.scrollIntoView({ block: "center" });
  }, [opened]);
  return (
    <Card
      headingLevel={3}
      title={<span ref={titleRef} tabIndex={-1} style={{ outline: "none" }}>{title}</span>}
      description="The records behind this figure."
      action={<SecondaryButton size="md" onClick={onClose}>Close</SecondaryButton>}
    >
      <div className="flex flex-col gap-5">
        {counted.length === 0
          ? <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>No record counts here.</p>
          : <DataTable caption={title} columns={columnsOf(opened, links)} rows={counted} rowKey={({ record }) => `${record.kind} ${record.id}`} mobile="stack" isLong />}
        <LeftOut records={leftOut} onOpen={links.openRecord} />
      </div>
    </Card>
  );
}

export type OpenFigure = (opened: Opened) => void;

/** A part of a page whose figures open what is behind them, right under it. Closing it goes back to the figure. */
export function WithRecords({ links, children }: { links: RecordLinks; children: (open: OpenFigure) => ReactNode }) {
  const [opened, setOpened] = useState<Opened | null>(null);
  const openerRef = useRef<Element | null>(null);
  const open = (next: Opened) => {
    openerRef.current = document.activeElement;
    setOpened(next);
  };
  const close = () => {
    setOpened(null);
    if (openerRef.current instanceof HTMLElement && openerRef.current.isConnected) openerRef.current.focus();
  };
  return (
    <>
      {children(open)}
      {opened !== null && <BehindRecords key={opened.title} opened={opened} links={links} onClose={close} />}
    </>
  );
}
