"use client";

/**
 * components/dashboard/profit/ProfitBoard.tsx
 *
 * What each agent brought the agency in a month, quarter or year. A deal with
 * something missing is counted apart, and every total opens what is behind it.
 */

import { useMemo, useRef, useState } from "react";
import { profitReport, type AgentProfit } from "../../../lib/profit/agentProfit";
import type { ClosedDeal } from "../../../lib/profit/closedDeals";
import type { DealResult } from "../../../lib/profit/dealProfit";
import { centsText } from "../../../lib/profit/money";
import { PERIOD_KINDS, periodOf, type PeriodKind } from "../../../lib/profit/periods";
import { Card, SecondaryButton, StatGrid, StatTile } from "../cards";
import { dayText } from "../listings/listingText";
import SlidingTabs from "../SlidingTabs";
import { EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { DataTable, PrimaryButton, TextAction, type DataTableColumn } from "../ui";
import BehindFigures, { behindOf } from "./BehindFigures";
import { DeleteQuestion, FigureButton, NOT_DELETED } from "./parts";
import { averageText, commissionReceived, commissionText, dealFigure, dealsText, notCountedText } from "./profitText";
import type { ProfitDesk } from "./useProfitDesk";

const KIND_OPTIONS = (Object.keys(PERIOD_KINDS) as PeriodKind[]).map((key) => ({ key, label: PERIOD_KINDS[key] }));
const FIRST_SHOWN = 5;
/** What stands for the whole agency where an agent's key would. */
const EVERYBODY = "";

/** Which period and whose figures are open. Held by the page, so a form that was closed returns to them. */
export interface BoardChoice {
  kind: PeriodKind;
  /** Periods back from the one today is in; negative. */
  steps: number;
  openKey: string | null;
}
export const FIRST_CHOICE: BoardChoice = { kind: "month", steps: 0, openKey: null };

/** Also the ones with something missing: they did close. */
const closedText = ({ deals, incomplete }: { deals: readonly unknown[]; incomplete: readonly unknown[] }): string => String(deals.length + incomplete.length);

function agentColumns(open: (key: string) => void, periodTitle: string): DataTableColumn<AgentProfit>[] {
  const countOf = ({ deals, incomplete }: AgentProfit) => ({ deals: deals.length, incomplete: incomplete.length });
  const isKnown = (agent: AgentProfit) => agent.deals.length > 0 || agent.incomplete.length === 0;
  const figure = (what: string, textOf: (agent: AgentProfit) => string) => {
    const FigureCell = (agent: AgentProfit) => <FigureButton label={`${what} of ${agent.name}, ${periodTitle}: ${textOf(agent)}. Show what is behind it`} onOpen={() => open(agent.key)}>{textOf(agent)}</FigureButton>;
    return FigureCell;
  };
  return [
    {
      key: "agent", label: "Agent", isRowHeader: true, minWidth: 150, sortValue: ({ name }) => name,
      cell: (agent) => <span className="block">{agent.name}{agent.incomplete.length > 0 && <span className="block" style={{ ...TYPE.caption, color: COLORS.ochre }}>{notCountedText(agent.incomplete.length)}</span>}</span>,
    },
    { key: "deals", label: "Deals closed", isNumeric: true, cell: figure("Deals closed", closedText), sortValue: ({ deals, incomplete }) => deals.length + incomplete.length, sortFirstDirection: "descending" },
    { key: "keeps", label: "Agency keeps", isNumeric: true, cell: figure("Agency keeps", (agent) => dealFigure(agent.keeps, countOf(agent))), sortValue: (agent) => (isKnown(agent) ? agent.keeps : null), sortFirstDirection: "descending" },
    { key: "keepsEach", label: "Kept per deal", isNumeric: true, cell: figure("Kept per deal", (agent) => averageText(agent.keeps, countOf(agent))) },
    { key: "costs", label: "Direct costs", isNumeric: true, cell: figure("Direct costs", ({ costs }) => centsText(costs)), sortValue: ({ costs }) => costs, sortFirstDirection: "descending" },
    { key: "profit", label: "Agent profit", isNumeric: true, color: COLORS.ink, cell: figure("Agent profit", (agent) => dealFigure(agent.profit, countOf(agent))), sortValue: (agent) => (isKnown(agent) ? agent.profit : null), sortFirstDirection: "descending" },
    { key: "profitEach", label: "Profit per deal", isNumeric: true, cell: figure("Profit per deal", (agent) => averageText(agent.profit, countOf(agent))) },
  ];
}

interface BoardProps {
  desk: ProfitDesk;
  choice: BoardChoice;
  onChoose: (choice: BoardChoice) => void;
  onEnter: (from: ClosedDeal | null) => void;
  onOpenDeal: (dealId: string) => void;
  onImport: () => void;
  say: (text: string) => void;
}

/** Every deal that is not complete, whatever period is on the screen: it is work to do. */
function NotCounted({ results, onOpenDeal, onDelete, say }: Pick<BoardProps, "say"> & { results: readonly DealResult[]; onOpenDeal: (dealId: string) => void; onDelete: (result: DealResult) => Promise<string | null> }) {
  const [askedId, setAskedId] = useState<string | null>(null);
  const [isAll, setIsAll] = useState(false);
  if (results.length === 0) return null;
  const shown = isAll ? results : results.slice(0, FIRST_SHOWN);
  return (
    <Card title="Not counted yet" description="These deals are in no total until the missing amounts are entered. Enter 0 where there was none.">
      <ul>
        {shown.map((result) => {
          const { deal, missing } = result;
          return (
            <li key={deal.id} className="py-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
              {askedId === deal.id
                ? <DeleteQuestion subject={deal.address} onDelete={() => onDelete(result)} onKeep={() => { setAskedId(null); say(NOT_DELETED); }}>The deal and its amounts are deleted.</DeleteQuestion>
                : (
                  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
                    <div className="min-w-0 flex-1 basis-64">
                      <p className="break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{deal.address}</p>
                      <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>Closed {dayText(deal.closedOn)}. {deal.agents.map(({ name }) => name).join(", ")}</p>
                      <p style={{ ...TYPE.body, color: COLORS.ink }}>Missing: {missing.join(", ")}</p>
                    </div>
                    <span className="flex gap-2">
                      <SecondaryButton size="md" ariaLabel={`Complete ${deal.address}`} onClick={() => onOpenDeal(deal.id)}>Complete</SecondaryButton>
                      <SecondaryButton size="md" ariaLabel={`Delete ${deal.address}`} onClick={() => setAskedId(deal.id)}>Delete</SecondaryButton>
                    </span>
                  </div>
                )}
            </li>
          );
        })}
      </ul>
      {!isAll && results.length > FIRST_SHOWN && <TextAction className="min-h-[44px]" onClick={() => setIsAll(true)}>Show all {results.length}</TextAction>}
    </Card>
  );
}

function ToEnter({ deals, onEnter }: { deals: readonly ClosedDeal[]; onEnter: (from: ClosedDeal) => void }) {
  const [isAll, setIsAll] = useState(false);
  if (deals.length === 0) return null;
  return (
    <Card title="Closed deals to enter" description="Your closed listings and past clients' homes that are not entered here yet. Only the address, the day and the agent are taken over.">
      <ul>
        {(isAll ? deals : deals.slice(0, FIRST_SHOWN)).map((deal) => (
          <li key={deal.sourceKey} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <p className="min-w-0 flex-1 basis-64 break-words" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
              <span style={{ fontWeight: 600, color: COLORS.ink }}>{deal.address}</span><br />
              {deal.from === "listing" ? "Listing" : "Past client"}, closed {dayText(deal.closedOn)}{deal.agent.name !== "" && `, ${deal.agent.name}`}
            </p>
            <SecondaryButton size="md" ariaLabel={`Enter ${deal.address}`} onClick={() => onEnter(deal)}>Enter amounts</SecondaryButton>
          </li>
        ))}
      </ul>
      {!isAll && deals.length > FIRST_SHOWN && <TextAction className="min-h-[44px]" onClick={() => setIsAll(true)}>Show all {deals.length}</TextAction>}
    </Card>
  );
}

export default function ProfitBoard({ desk, choice, onChoose, onEnter, onOpenDeal, onImport, say }: BoardProps) {
  const { book, today, records } = desk;
  const { kind, steps, openKey } = choice;
  const period = useMemo(() => periodOf(kind, today, steps), [kind, today, steps]);
  const report = useMemo(() => profitReport(book, period, today), [book, period, today]);
  const previous = useMemo(() => periodOf(kind, today, steps - 1), [kind, today, steps]);
  const receivedBefore = useMemo(() => commissionReceived(profitReport(book, previous, today)), [book, previous, today]);
  const unfinished = useMemo(() => book.results.filter(({ figures }) => figures === null), [book]);
  // The focus goes to what a figure opened, and back to the figure. Another period leaves it alone.
  const [request, setRequest] = useState(0);
  const openerRef = useRef<Element | null>(null);
  const open = (key: string) => {
    openerRef.current = document.activeElement;
    setRequest((count) => count + 1);
    onChoose({ ...choice, openKey: key });
  };
  const close = () => {
    onChoose({ ...choice, openKey: null });
    if (openerRef.current instanceof HTMLElement && openerRef.current.isConnected) openerRef.current.focus();
    else say("Closed.");
  };
  const goTo = (next: Pick<BoardChoice, "kind" | "steps">) => {
    setRequest(0);
    onChoose({ ...next, openKey });
  };
  const behind = openKey === null ? null : behindOf(report, openKey === EVERYBODY ? null : openKey);
  const counted = { deals: report.deals.length, incomplete: report.incomplete.length };
  const actions = <div className="flex flex-wrap gap-3"><PrimaryButton onClick={() => onEnter(null)}>Enter a deal</PrimaryButton><SecondaryButton size="md" onClick={onImport}>Import deals</SecondaryButton></div>;
  const remove = async ({ deal }: DealResult): Promise<string | null> => {
    const wrong = await desk.save([{ id: deal.id, kind: "deal", version: deal.version, data: null }]);
    if (wrong === null) say(`${deal.address} was deleted.`);
    return wrong;
  };
  const total = (what: string, text: string) => <FigureButton label={`${what}, ${period.title}: ${text}. Show what is behind it`} onOpen={() => open(EVERYBODY)}>{text}</FigureButton>;

  if (records.deals.length === 0 && records.costs.length === 0) {
    return (
      <>
        <Card><EmptyState title="No deals entered yet" action={actions}>Enter what your agency received on a closed deal, what the agent got and what else it cost. You then see what each agent brings your agency.</EmptyState></Card>
        <ToEnter deals={desk.toEnter} onEnter={onEnter} />
      </>
    );
  }
  return (
    <>
      <Card
        headingLevel={3}
        title={period.title}
        description={`${dayText(period.from)} to ${dayText(period.to)}, by closing date.`}
        action={actions}
      >
        <div className="flex flex-col gap-5">
          <div className="no-print flex flex-wrap items-center gap-3">
            <SlidingTabs label="Period" options={KIND_OPTIONS} active={kind} onChange={(next) => goTo({ kind: next, steps: 0 })} className="w-full max-w-xs" />
            <SecondaryButton size="md" ariaLabel={`Previous ${kind}`} onClick={() => goTo({ kind, steps: steps - 1 })}>Previous</SecondaryButton>
            <SecondaryButton size="md" ariaLabel={`Next ${kind}`} disabled={steps >= 0} onClick={() => goTo({ kind, steps: steps + 1 })}>Next</SecondaryButton>
            <span role="status" className="sr-only">{period.title}</span>
          </div>
          <StatGrid label={`All agents, ${period.title}`}>
            <StatTile label="Deals closed" detail={notCountedText(counted.incomplete)}>{total("Deals closed", closedText(report))}</StatTile>
            <StatTile label="Commission received" detail={<>{steps === 0 && <span className="block">So far, to {dayText(today)}</span>}<span className="block">{previous.title}: {commissionText(receivedBefore)}</span>{receivedBefore.incomplete > 0 && <span className="block">{notCountedText(receivedBefore.incomplete)}</span>}</>}>{total("Commission received", commissionText(commissionReceived(report)))}</StatTile>
            <StatTile label="Agency keeps" detail={counted.deals > 0 ? `${averageText(report.keeps, counted)} per deal` : undefined}>{total("Agency keeps", dealFigure(report.keeps, counted))}</StatTile>
            <StatTile label="Direct costs" detail="Put down to agents">{total("Direct costs", centsText(report.costs))}</StatTile>
            <StatTile label="Agent profit" detail={counted.deals > 0 ? `${averageText(report.profit, counted)} per deal` : undefined} tone={report.profit < 0 ? "negative" : "neutral"}>{total("Agent profit", dealFigure(report.profit, counted))}</StatTile>
          </StatGrid>
          {report.agents.length === 0
            ? <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>No deal closed and no cost fell in this period.</p>
            : <DataTable caption={`Profit per agent, ${period.title}`} columns={agentColumns(open, period.title)} rows={report.agents} rowKey={({ key }) => key} mobile="stack" minWidth={860} defaultSort={{ key: "profit", direction: "descending" }} />}
          <p className="max-w-3xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
            Agency keeps is the commission received, minus agent pay, referral and franchise fees and deal costs. Agent profit is that minus the direct costs. A deal with co-agents counts as a deal for each of them, with only their part of the money{report.agents.reduce((sum, agent) => sum + Number(closedText(agent)), 0) > Number(closedText(report)) ? `, and once in the total of ${dealsText(Number(closedText(report)))}` : ""}. The averages are per deal with nothing missing.
          </p>
        </div>
      </Card>
      {behind && (
        <BehindFigures
          key={openKey} request={request} behind={behind} periodTitle={period.title} onOpenDeal={onOpenDeal}
          nameOfCost={({ cost }) => book.names.get(book.keyOf(cost.agent)) ?? cost.agent.name}
          onClose={close}
        />
      )}
      <NotCounted results={unfinished} onOpenDeal={onOpenDeal} onDelete={remove} say={say} />
      <ToEnter deals={desk.toEnter} onEnter={onEnter} />
    </>
  );
}
