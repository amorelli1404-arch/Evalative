"use client";

/**
 * components/dashboard/today/Attention.tsx
 *
 * The list on Tasks (TasksView.tsx): what needs the agent today (./attentionItems.ts), each row opening what it is
 * about, and below it the follow-ups: the ones that are due stand in
 * the list and are finished there, the rest wait under it.
 */

import { useId, useRef, useState } from "react";
import { MAX_FOLLOW_UPS, toggleFollowUp, type FollowUp } from "../../../lib/followUps";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import NotChecked from "../agency/NotChecked";
import { useAgency } from "../agency/AgencyProvider";
import { useTypicalDays } from "../agency/useListingMarket";
import { NothingChosen } from "../agency/PeopleFilter";
import { usePeopleChoice } from "../agency/usePeopleChoice";
import { missingClientChoice } from "../../../lib/agency/workScope";
import { useWorkScope } from "../agency/useWorkScope";
import { Card, TONE } from "../cards";
import FollowUps, { FollowUpCheck } from "../home/FollowUps";
import { useFollowUps } from "../home/useFollowUps";
import DueText from "../clients/DueText";
import { COLORS, TYPE } from "../theme";
import { TextAction, useShowMore } from "../ui";
import { Icon } from "../workspace/icons";
import { attentionList, type AttentionInput, type FollowUpItem, type OpenableItem } from "./attentionItems";
import { openAttentionItem, type TodayActions } from "./useTodayActions";

/** The rest wait behind one button. */
const SHOWN = 20;
/** What it is, what to do, and when: one line on a wide screen, one under the other on a phone. */
const ROW_GRID = "grid w-full items-center gap-x-5 gap-y-1 md:grid-cols-[150px_minmax(0,1fr)_170px_16px]";

const KindLabel = ({ children }: { children: string }) => <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{children}</span>;

function OpenableRow({ item, onOpen }: { item: OpenableItem; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className={`ws-row min-h-[44px] px-2 py-3 text-left ${ROW_GRID}`}>
      <KindLabel>{item.label}</KindLabel>
      <span className="min-w-0">
        <span className="block break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{item.title}</span>
        {item.details.map((detail) => <span key={detail} className="block break-words" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{detail}</span>)}
      </span>
      <span style={{ ...TYPE.caption, fontWeight: 500, color: item.tone === "neutral" ? COLORS.inkMuted : TONE[item.tone].fg }}>{item.flag}</span>
      <span aria-hidden="true" className="hidden md:block no-print" style={{ color: COLORS.inkFaint }}><Icon name="chevron" size={16} /></span>
    </button>
  );
}

function DueFollowUpRow({ entry, records, isYours, onToggle, onOpenProperty }: { entry: FollowUpItem; records: readonly PropertyRecord[]; isYours: boolean; onToggle: (item: FollowUp) => void; onOpenProperty: (id: string) => void }) {
  return (
    <div className={`px-2 py-1 ${ROW_GRID}`}>
      <KindLabel>{isYours ? "Your follow-up" : "Follow-up"}</KindLabel>
      <FollowUpCheck item={entry.item} record={records.find((record) => record.id === entry.item.propertyId) ?? null} onToggle={onToggle} onOpenProperty={onOpenProperty} />
      <DueText due={entry.due} />
    </div>
  );
}

/** Active listings with a figure missing: said once and quietly. */
function Unchecked({ titles, isLoading, onOpen }: { titles: readonly string[]; isLoading: boolean; onOpen: () => void }) {
  if (titles.length === 0) return null;
  const style = { ...TYPE.caption, color: COLORS.inkMuted };
  if (isLoading) return <p className="mt-3" role="status" style={style}>Checking days on market around your active listings.</p>;
  return (
    <p className="mt-3" style={style}>
      {titles.length === 1 ? "1 active listing has" : `${titles.length} active listings have`} no days on market to compare: {titles.join(", ")}. The start date or the local typical figure is missing. <TextAction className="no-print" onClick={onOpen}>Open the active listings</TextAction>
    </p>
  );
}

interface AttentionProps extends Omit<AttentionInput, "followUps"> {
  /** Only saved properties: what a follow-up can be about. */
  ownRecords: readonly PropertyRecord[];
  isSample: boolean;
  isLoadingTypical: boolean;
  actions: TodayActions;
}

export default function Attention({ ownRecords, isSample, isLoadingTypical, actions, ...input }: AttentionProps) {
  const followUps = useFollowUps();
  const scope = useWorkScope();
  const { nothing, isYours, isShown } = usePeopleChoice();
  // Only the list is of the people chosen. What is added or changed starts from all of them.
  const theirs = followUps.items.filter(({ id }) => isShown("task", id));
  // Without any work of theirs there is nothing to say about what is due.
  const hasNoWork = nothing !== null && input.rows.length + input.listings.length + theirs.length === 0;
  const [isShowingAll, setIsShowingAll] = useState(false);
  const [status, setStatus] = useState("");
  const statusRef = useRef<HTMLParagraphElement>(null);
  const listId = useId();
  const { items, unchecked } = attentionList({ ...input, followUps: theirs, missingClient: scope === null ? undefined : missingClientChoice(scope) });
  // The same request as the page's own, for every listing, so nothing is loaded twice.
  const { isUnread, retry } = useTypicalDays(useAgency().listings, ownRecords);
  const unread = input.listings.filter(isUnread).flatMap((listing) => input.recordOf(listing.propertyId)?.title ?? []);
  const all = useShowMore(items);
  const shown = isShowingAll ? all.shown : items.slice(0, SHOWN);
  const dueIds = new Set(items.flatMap((item) => (item.kind === "followUp" ? [item.id] : [])));

  // Ticking one moves it to the other list. The focus goes along, or to the line that says what happened.
  const toggle = (item: FollowUp) => {
    followUps.update((list) => toggleFollowUp(list, item.id));
    setStatus(item.isDone ? `Open again: ${item.text}` : `Done: ${item.text}`);
    window.requestAnimationFrame(() => {
      const box = document.getElementById(item.id);
      box?.focus();
      if (box === null || document.activeElement !== box) statusRef.current?.focus();
    });
  };

  return (
    <Card headingLevel={2} titleId="attention-title" title="What needs attention" tag={isSample ? "Sample data" : undefined}>
      {items.length === 0 && !isLoadingTypical && hasNoWork && <NothingChosen />}
      {items.length === 0 && !isLoadingTypical && !hasNoWork && <p style={{ ...TYPE.body, color: COLORS.ink }}>{unread.length > 0 ? "Nothing else needs your attention today." : "Nothing needs your attention today."}</p>}
      {items.length > 0 && (
        <ul id={listId}>
          {shown.map((item) => (
            <li key={item.kind === "followUp" ? item.id : `${item.label}:${item.id}`} className="-mx-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
              {item.kind === "followUp" ? <DueFollowUpRow entry={item} records={ownRecords} isYours={isYours} onToggle={toggle} onOpenProperty={actions.openProperty} /> : <OpenableRow item={item} onOpen={() => openAttentionItem(item, actions)} />}
            </li>
          ))}
        </ul>
      )}
      {isShowingAll && all.more}
      {items.length > SHOWN && (
        <button type="button" aria-expanded={isShowingAll} aria-controls={listId} onClick={() => setIsShowingAll(!isShowingAll)} className="ws-link text-sm no-print mt-1" style={{ fontFamily: TYPE.body.fontFamily, color: COLORS.ink }}>
          {isShowingAll ? "Show fewer" : `Show all ${items.length.toLocaleString("en-US")}`}
        </button>
      )}
      <NotChecked className="mt-3" titles={unread} onRetry={retry} />
      <Unchecked titles={unchecked.filter((title) => !unread.includes(title))} isLoading={isLoadingTypical} onOpen={() => actions.openListings("active")} />
      <p ref={statusRef} role="status" tabIndex={-1} className={status === "" ? "sr-only" : "mt-3"} style={{ ...TYPE.caption, color: COLORS.ink }}>{status}</p>
      <FollowUps
        items={theirs.filter((item) => !dueIds.has(item.id))}
        hasDue={dueIds.size > 0}
        isFull={followUps.items.length >= MAX_FOLLOW_UPS}
        isKept={followUps.isKept}
        today={input.today}
        records={ownRecords}
        update={followUps.update}
        onToggle={toggle}
        onOpenProperty={actions.openProperty}
        onSay={(message) => { setStatus(message); window.requestAnimationFrame(() => statusRef.current?.focus()); }}
      />
    </Card>
  );
}
