"use client";

/**
 * components/dashboard/profit/BehindFigures.tsx
 *
 * The deals and costs a total is made of, for one agent or for all of them.
 * Every line can be opened to be changed.
 */

import { useEffect, useRef } from "react";
import type { CostDay, ProfitReport } from "../../../lib/profit/agentProfit";
import type { AgentPart, DealResult } from "../../../lib/profit/dealProfit";
import { centsText } from "../../../lib/profit/money";
import { COST_KINDS } from "../../../lib/profit/types";
import { Card, SecondaryButton } from "../cards";
import { dayText } from "../listings/listingText";
import { COLORS, TYPE } from "../theme";
import { DataTable, type DataTableColumn } from "../ui";
import { dealsText, notCountedText } from "./profitText";

/** One line: the whole deal, or an agent's part of it. */
interface DealLine {
  result: DealResult;
  commission: number;
  pay: number;
  fees: number;
  keeps: number;
  part: AgentPart | null;
}

export interface Behind {
  name: string | null;
  lines: DealLine[];
  incomplete: readonly DealResult[];
  costDays: readonly CostDay[];
  keeps: number;
  costs: number;
  profit: number;
}

/** `key` is an agent's, or null for the whole agency. Null when the agent has nothing in this period. */
export function behindOf(report: ProfitReport, key: string | null): Behind | null {
  if (key === null) {
    const lines = report.deals.flatMap((result) => (result.figures === null ? [] : [{ ...result.figures, result, part: null }]));
    return { ...report, name: null, lines };
  }
  const agent = report.agents.find((one) => one.key === key);
  if (!agent) return null;
  return { ...agent, lines: agent.deals.map(({ result, part }) => ({ result, part, commission: part.commission, pay: part.pay, fees: part.fees, keeps: part.keeps })) };
}

const otherAgents = ({ result, part }: DealLine): string =>
  part === null
    ? result.deal.agents.map(({ name }) => name).join(", ")
    : result.deal.agents.filter((_, index) => result.agentKeys[index] !== part.key).map(({ name }) => name).join(", ");

function capNote({ part }: DealLine): string | null {
  if (!part?.cap) return null;
  const { limit, before, after } = part.cap;
  if (before >= limit) return `Cap of ${centsText(limit)} was reached before`;
  return after >= limit ? `Reaches the cap of ${centsText(limit)}` : null;
}

function DealCell({ line }: { line: DealLine }) {
  const others = otherAgents(line);
  const cap = capNote(line);
  return (
    <span className="block min-w-0 break-words">
      {line.result.deal.address}
      {others !== "" && <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{line.part === null ? others : `${line.part.share}% of the deal, with ${others}`}</span>}
      {cap && <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{cap}</span>}
    </span>
  );
}

const COST_COLUMNS: DataTableColumn<CostDay & { name: string }>[] = [
  { key: "for", label: "Cost", isRowHeader: true, cell: ({ cost }) => (cost.note === "" ? COST_KINDS[cost.kind] : `${COST_KINDS[cost.kind]}: ${cost.note}`) },
  { key: "agent", label: "Agent", cell: ({ name }) => name },
  { key: "on", label: "Day", cell: ({ on }) => dayText(on) },
  { key: "amount", label: "Amount", isNumeric: true, cell: ({ cost }) => centsText(cost.amount) },
];

interface BehindFiguresProps {
  behind: Behind;
  periodTitle: string;
  nameOfCost: (day: CostDay) => string;
  /** Goes up with each figure that is opened. 0 when nobody asked just now, and then the focus stays where it is. */
  request: number;
  onOpenDeal: (dealId: string) => void;
  onClose: () => void;
}

export default function BehindFigures({ behind, periodTitle, nameOfCost, request, onOpenDeal, onClose }: BehindFiguresProps) {
  const { name, lines, incomplete, costDays, keeps, costs, profit } = behind;
  const titleRef = useRef<HTMLSpanElement>(null);
  // The button that opened it is further up the page.
  useEffect(() => {
    if (request === 0) return;
    titleRef.current?.focus({ preventScroll: true });
    titleRef.current?.scrollIntoView({ block: "center" });
  }, [request]);
  const columns: DataTableColumn<DealLine>[] = [
    { key: "deal", label: "Deal", isRowHeader: true, minWidth: 200, cell: (line) => <DealCell line={line} /> },
    { key: "closed", label: "Closed", cell: ({ result }) => dayText(result.deal.closedOn), sortValue: ({ result }) => result.deal.closedOn, sortFirstDirection: "descending" },
    { key: "commission", label: "Commission", isNumeric: true, cell: ({ commission }) => centsText(commission) },
    { key: "pay", label: "Agent pay", isNumeric: true, cell: ({ pay }) => centsText(pay) },
    { key: "fees", label: "Fees and costs", isNumeric: true, cell: ({ fees }) => centsText(fees) },
    { key: "keeps", label: "Agency keeps", isNumeric: true, color: COLORS.ink, cell: (line) => centsText(line.keeps), sortValue: (line) => line.keeps, sortFirstDirection: "descending" },
    { key: "open", label: "Change", cell: ({ result }) => <SecondaryButton size="md" ariaLabel={`Change ${result.deal.address}`} onClick={() => onOpenDeal(result.deal.id)}>Change</SecondaryButton> },
  ];
  return (
    <Card
      headingLevel={3}
      title={<span ref={titleRef} tabIndex={-1} style={{ outline: "none" }}>{name ?? "All agents"}, {periodTitle}</span>}
      description={name === null ? "The deals and costs behind these totals." : `The deals and costs behind ${name}'s figures. On a shared deal, only their part.`}
      action={<SecondaryButton size="md" onClick={onClose}>Close</SecondaryButton>}
    >
      <div className="flex flex-col gap-5">
        {lines.length === 0 ? <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>No complete deal closed in this period.</p> : <DataTable caption={`Deals of ${name ?? "all agents"}`} columns={columns} rows={lines} rowKey={({ result }) => result.deal.id} mobile="stack" />}
        {incomplete.length > 0 && (
          <div>
            <p style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{notCountedText(incomplete.length)}</p>
            <ul>
              {incomplete.map(({ deal, missing }) => (
                <li key={deal.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-2">
                  <p className="min-w-0 flex-1 basis-64 break-words" style={{ ...TYPE.body, color: COLORS.inkMuted }}><span style={{ color: COLORS.ink }}>{deal.address}</span>, closed {dayText(deal.closedOn)}. Missing: {missing.join(", ")}</p>
                  <SecondaryButton size="md" ariaLabel={`Complete ${deal.address}`} onClick={() => onOpenDeal(deal.id)}>Complete</SecondaryButton>
                </li>
              ))}
            </ul>
          </div>
        )}
        {costDays.length > 0 && <DataTable caption={`Costs for ${name ?? "all agents"}`} columns={COST_COLUMNS} rows={costDays.map((day) => ({ ...day, name: nameOfCost(day) }))} rowKey={({ cost, on }) => `${cost.id} ${on}`} mobile="stack" />}
        <p className="tabular-nums" style={{ ...TYPE.body, color: COLORS.ink }}>
          {lines.length > 0 || incomplete.length === 0
            ? <>Agency keeps {centsText(keeps)} from {dealsText(lines.length)} − costs {centsText(costs)} = <strong>agent profit {centsText(profit)}</strong></>
            : <>Costs {centsText(costs)}. The profit is not known until a deal is complete.</>}
        </p>
      </div>
    </Card>
  );
}
