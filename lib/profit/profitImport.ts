/**
 * lib/profit/profitImport.ts
 *
 * Closed deals from a CSV file of the owner, for example a commission sheet:
 * one row for each deal, with a second agent in columns of its own. Every row
 * is checked before anything is added. An amount that is blank or cannot be
 * read stays "not entered" and is said, and is never taken for zero.
 */

import type { DealData } from "../api/profit";
import { guessColumns, readDay, type CheckedRow, type CsvTable, type RowStatus } from "../csvImport";
import { tidy } from "../listings";
import { agentNamed, isSameDeal } from "./closedDeals";
import { DEAL_AMOUNTS, DEAL_AMOUNT_KEYS, FIRST_DAY, MAX_ADDRESS, MAX_NAME, type DealAmount } from "./dealForm";
import { readCents, readPercent } from "./money";
import type { AgentRef, ProfitDeal } from "./types";

export const PROFIT_FIELDS = [
  { key: "address", label: "Address", isRequired: true },
  { key: "closedOn", label: "Closing date", isRequired: true },
  { key: "agent", label: "Agent", isRequired: true },
  { key: "salePrice", label: "Sale price", isRequired: false },
  { key: "commission", label: "Commission your agency received ($)", isRequired: false },
  { key: "split", label: "Agent's split (%)", isRequired: false },
  { key: "pay", label: "Agent's pay ($), if there was no split", isRequired: false },
  { key: "referralFee", label: "Referral fee ($)", isRequired: false },
  { key: "franchiseFee", label: "Franchise fee ($)", isRequired: false },
  { key: "otherCosts", label: "Other deal costs ($)", isRequired: false },
  { key: "agent2", label: "Second agent", isRequired: false },
  { key: "share2", label: "Second agent's part of the deal (%)", isRequired: false },
  { key: "split2", label: "Second agent's split (%)", isRequired: false },
  { key: "pay2", label: "Second agent's pay ($)", isRequired: false },
] as const;
export type ProfitField = (typeof PROFIT_FIELDS)[number]["key"];
export type ProfitMapping = Record<ProfitField, number | null>;

const SECOND = "(co ?agent|second agent|agent 2|2nd agent)";
const NAMES: Record<ProfitField, readonly RegExp[]> = {
  address: [/^(property |full |street )?address$/, /^property$/],
  closedOn: [/^(closing|closed|close|sold|sale|settlement) ?date$/, /^(date closed|closed on|closed)$/],
  agent: [/^agent( ?1)?( ?name)?$/, /^(listing|selling|first) agent( ?name)?$/],
  salePrice: [/^(sale|sales|sold|close|closed|closing|purchase) ?price$/, /^price$/],
  // A percentage is not what was received, so a bare "Commission %" is not taken.
  commission: [/^(gross |total )?commission( received| income| amount)?( \(?\$\)?)?$/, /^gci$/],
  split: [/^(agent'?s? )?split( ?\(?%\)?| percent)?$/],
  pay: [/^(agent'?s? )?(pay|paid|payout)( ?\(?\$\)?)?$/, /^agent'?s? commission( paid)?( ?\(?\$\)?)?$/],
  referralFee: [/^referral( fee)?( paid)?( ?\(?\$\)?)?$/],
  franchiseFee: [/^(franchise|royalty)( fee)?( ?\(?\$\)?)?$/],
  otherCosts: [/^other( deal)? costs?( ?\(?\$\)?)?$/, /^(deal|transaction) (costs?|fees?)( ?\(?\$\)?)?$/],
  agent2: [new RegExp(`^${SECOND}( ?name)?$`)],
  share2: [new RegExp(`^${SECOND}('?s)? (part|share)( of the deal)?( ?\\(?%\\)?)?$`)],
  split2: [new RegExp(`^${SECOND}('?s)? split( ?\\(?%\\)?)?$`)],
  pay2: [new RegExp(`^${SECOND}('?s)? (pay|paid|payout)( ?\\(?\\$\\)?)?$`)],
};

export const guessProfitMapping = (headers: readonly string[]): ProfitMapping => guessColumns(headers, PROFIT_FIELDS.map(({ key }) => key), NAMES);

export interface ProfitCheckOptions {
  mapping: ProfitMapping;
  team: readonly AgentRef[];
  entered: readonly ProfitDeal[];
  today: string;
}

interface Reading {
  address: string;
  deal: DealData | null;
  notes: string[];
}

type Cell = (field: ProfitField) => string;

/** A split as a file writes it. 0.7 can be 70% as a spreadsheet keeps it, or a typing mistake, so it is not guessed. */
function readSplit(text: string, whose: string): { split: number | null; error: string | null } {
  const split = readPercent(text);
  if (split === undefined) return { split: null, error: `${whose} "${text}" cannot be read as a percentage.` };
  if (split !== null && split > 0 && split <= 1 && !text.includes("%")) return { split: null, error: `${whose} is ${text}. Write 70 for 70%.` };
  return { split, error: null };
}

function readAgent(cell: Cell, team: readonly AgentRef[], fields: { name: ProfitField; split: ProfitField; pay: ProfitField }, share: number): { agent: DealData["agents"][number]; errors: string[] } {
  const ref = agentNamed(tidy(cell(fields.name), MAX_NAME), team);
  const { split, error } = readSplit(cell(fields.split), `The split of ${ref.name}`);
  const pay = readCents(cell(fields.pay));
  const errors = [error, pay === undefined ? `The pay of ${ref.name}, "${cell(fields.pay)}", cannot be read.` : null].filter((text): text is string => text !== null);
  // What was paid is a fact; the split beside it is how it came about.
  return { agent: { id: ref.id, name: ref.name, share, split: typeof pay === "number" ? null : split, pay: pay ?? null }, errors };
}

function readBothAgents(cell: Cell, team: readonly AgentRef[]): { agents: DealData["agents"]; errors: string[] } {
  if (cell("agent") === "") return { agents: [], errors: ["No agent."] };
  const isAlone = cell("agent2") === "";
  // A sheet may have zeros where there was no second agent.
  if (isAlone && (["share2", "split2", "pay2"] as const).some((field) => !/^[\s$%0.,-]*$/.test(cell(field)))) return { agents: [], errors: ["The second agent has no name."] };
  const { split: share2, error } = isAlone ? { split: 0, error: null } : readSplit(cell("share2"), "The second agent's part of the deal");
  const shareError = error ?? (!isAlone && (!share2 || share2 === 100) ? "No part of the deal for the second agent." : null);
  if (shareError !== null || share2 === null) return { agents: [], errors: [shareError ?? "No part of the deal for the second agent."] };
  const first = readAgent(cell, team, { name: "agent", split: "split", pay: "pay" }, Math.round((100 - share2) * 1000) / 1000);
  if (isAlone) return { agents: [first.agent], errors: first.errors };
  const second = readAgent(cell, team, { name: "agent2", split: "split2", pay: "pay2" }, share2);
  const isTwice = first.agent.name.toLowerCase() === second.agent.name.toLowerCase();
  return { agents: [first.agent, second.agent], errors: [...first.errors, ...second.errors, ...(isTwice ? ["The same agent is there twice."] : [])] };
}

function readDeal(cells: readonly string[], { mapping, team, today }: ProfitCheckOptions): Reading {
  const cell: Cell = (field) => { const at = mapping[field]; return at === null ? "" : (cells[at] ?? "").trim(); };
  const address = tidy(cell("address"), MAX_ADDRESS);
  const closedOn = readDay(cell("closedOn"));
  const { agents, errors: agentErrors } = readBothAgents(cell, team);
  const amounts = DEAL_AMOUNT_KEYS.map((key) => ({ key, typed: cell(key), cents: readCents(cell(key)) }));
  const errors = [
    address === "" ? "No address." : null,
    closedOn === null ? "No closing date." : closedOn === undefined ? `Closing date "${cell("closedOn")}" cannot be read.` : closedOn > today ? "The closing date is in the future." : closedOn < FIRST_DAY ? "The closing date is too long ago." : null,
    ...agentErrors,
    ...amounts.filter(({ cents }) => cents === undefined).map(({ key, typed }) => `${DEAL_AMOUNTS[key]} "${typed}" cannot be read.`),
  ].filter((text): text is string => text !== null);
  if (errors.length > 0 || !closedOn) return { address, deal: null, notes: errors };
  const cents = Object.fromEntries(amounts.map(({ key, cents: value }) => [key, value ?? null])) as Record<DealAmount, number | null>;
  const blank = amounts.filter(({ key, cents: value }) => value === null && key !== "salePrice").map(({ key }) => DEAL_AMOUNTS[key].toLowerCase());
  const notes = blank.length === 0 ? [] : [`Not in the file: ${blank.join(", ")}. The deal counts once you enter ${blank.length === 1 ? "it" : "them"}, 0 if there was none.`];
  return { address, notes, deal: { ...cents, address, closedOn, agents, splitBase: null, note: "", sourceKey: null } };
}

/** Every row of the file, checked and in its order. */
export function checkProfitRows(table: CsvTable, options: ProfitCheckOptions): CheckedRow<DealData>[] {
  return table.rows.reduce<CheckedRow<DealData>[]>((checked, { line, cells }) => {
    const { address, deal, notes } = readDeal(cells, options);
    const row = (status: RowStatus, texts: string[]) => [...checked, { line, status, comparable: deal, address, notes: texts }];
    if (deal === null) return row("error", notes);
    if (options.entered.some((one) => isSameDeal(one, deal))) return row("duplicate", ["This deal is entered already."]);
    const twin = checked.find(({ comparable }) => comparable !== null && isSameDeal(comparable, deal));
    return twin ? row("duplicate", [`Same as row ${twin.line}. A second agent goes in the same row.`]) : row("ready", notes);
  }, []);
}
