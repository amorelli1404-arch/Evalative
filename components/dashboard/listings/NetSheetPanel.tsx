"use client";

/**
 * components/dashboard/listings/NetSheetPanel.tsx
 *
 * The seller net sheet: what the client keeps at each strategy price, after
 * costs the agent enters. There is no net figure while a cost is missing. On
 * a phone each price is a card of its own instead of a column.
 */

import { PRICE_OPTIONS, PRICE_OPTION_KEYS, type Listing } from "../../../lib/listings";
import { COST_LABELS, missingCosts, netLabel, netSheet, type NetSheet, type NetSheetCosts } from "../../../lib/netSheet";
import { Card, Notice } from "../cards";
import { COLORS, TYPE } from "../theme";
import { SourceNote, formatCurrency } from "../ui";
import { AmountField, COST_RULE, PERCENT_RULE, amountText, type AmountRule } from "./fields";

/** What a net sheet is worked out from: a listing has it, and so does a valuation. */
type Priced = Pick<Listing, "prices" | "listPrice" | "costs">;
/** Returns what went wrong, or null. */
type PatchCosts = (change: (current: Pick<Listing, "costs">) => Pick<Listing, "costs">, message: string) => string | null;

const RULE = `1px solid ${COLORS.hairline}`;
const MUTED = { ...TYPE.caption, color: COLORS.inkMuted } as const;
const FIGURE = { ...TYPE.body, ...TYPE.figure, color: COLORS.ink } as const;

const COST_FIELDS: readonly { key: keyof NetSheetCosts; label: string; hint: string; rule: AmountRule }[] = [
  { key: "mortgagePayoff", label: `${COST_LABELS.mortgagePayoff} ($)`, hint: "Every loan the sale pays off. Enter 0 if there is none.", rule: COST_RULE },
  { key: "commissionPercent", label: `${COST_LABELS.commissionPercent} (% of price)`, hint: "Enter the rate in your listing agreement.", rule: PERCENT_RULE },
  { key: "closingCosts", label: `${COST_LABELS.closingCosts} ($)`, hint: "Title, transfer tax, escrow and recording.", rule: COST_RULE },
  { key: "otherCosts", label: `${COST_LABELS.otherCosts} ($, optional)`, hint: "Repairs, credits to the buyer or anything else.", rule: COST_RULE },
];

interface Column {
  label: string;
  sheet: NetSheet;
}

/** The prices to work out: the strategy's, or the list price while none is set. */
function pricesOf(listing: Priced): { label: string; price: number }[] {
  const strategy = PRICE_OPTION_KEYS.flatMap((key) => {
    const price = listing.prices[key];
    return price === null ? [] : [{ label: PRICE_OPTIONS[key], price }];
  });
  if (strategy.length > 0) return strategy;
  return listing.listPrice === null ? [] : [{ label: "List price", price: listing.listPrice }];
}

const taken = (amount: number): string => (amount === 0 ? formatCurrency(0) : formatCurrency(-amount));

interface Line {
  label: string;
  cell: (sheet: NetSheet) => string;
}

function linesOf(costs: NetSheetCosts): Line[] {
  return [
    { label: "Price", cell: (sheet) => formatCurrency(sheet.price) },
    { label: COST_LABELS.mortgagePayoff, cell: (sheet) => taken(sheet.mortgagePayoff) },
    { label: `${COST_LABELS.commissionPercent} (${amountText(costs.commissionPercent)}%)`, cell: (sheet) => taken(sheet.commission) },
    { label: COST_LABELS.closingCosts, cell: (sheet) => taken(sheet.closingCosts) },
    // Left blank is left out, which is not the same as nothing.
    { label: COST_LABELS.otherCosts, cell: (sheet) => (costs.otherCosts === null ? "Not entered" : taken(sheet.otherCosts)) },
  ];
}

function Net({ sheet }: { sheet: NetSheet }) {
  const color = sheet.isShortfall ? COLORS.clay : COLORS.ink;
  return (
    <>
      <span className="block" style={{ ...TYPE.stat, color }}>{formatCurrency(Math.abs(sheet.net))}</span>
      <span className="block mt-1" style={{ ...TYPE.caption, color: sheet.isShortfall ? COLORS.clay : COLORS.inkMuted }}>{netLabel(sheet)}</span>
    </>
  );
}

function NetTable({ columns, lines }: { columns: readonly Column[]; lines: readonly Line[] }) {
  return (
    <table className="w-full" style={{ borderCollapse: "collapse", tableLayout: "fixed" }}>
      <caption className="sr-only">Seller net sheet by price</caption>
      <thead>
        <tr>
          <th scope="col" className="py-2.5 pr-4 text-left" style={{ ...TYPE.fieldLabel, fontSize: "1rem", color: COLORS.inkMuted }}>At each price</th>
          {columns.map((column) => <th key={column.label} scope="col" className="py-2.5 pl-3 text-right" style={{ ...TYPE.fieldLabel, fontSize: "1rem", color: COLORS.ink }}>{column.label}</th>)}
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => (
          <tr key={line.label} style={{ borderTop: RULE }}>
            <th scope="row" className="py-2.5 pr-4 text-left font-normal" style={{ ...TYPE.body, color: COLORS.inkMuted }}>{line.label}</th>
            {columns.map((column) => <td key={column.label} className="py-2.5 pl-3 text-right" style={FIGURE}>{line.cell(column.sheet)}</td>)}
          </tr>
        ))}
        <tr style={{ borderTop: `1px solid ${COLORS.lineStrong}` }}>
          <th scope="row" className="py-3 pr-4 text-left align-top" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>After all costs</th>
          {columns.map((column) => <td key={column.label} className="py-3 pl-3 text-right align-top"><Net sheet={column.sheet} /></td>)}
        </tr>
      </tbody>
    </table>
  );
}

function NetCards({ columns, lines }: { columns: readonly Column[]; lines: readonly Line[] }) {
  return (
    <ul className="flex flex-col gap-4">
      {columns.map(({ label, sheet }) => (
        <li key={label} className="p-4" style={{ backgroundColor: COLORS.inset, border: RULE, borderRadius: "var(--ws-radius)" }}>
          <h4 className="mb-2" style={{ ...TYPE.subTitle, color: COLORS.ink }}>{label}</h4>
          <dl>
            {lines.map((line) => (
              <div key={line.label} className="flex flex-wrap justify-between gap-x-4 py-2" style={{ borderTop: RULE }}>
                <dt style={{ ...TYPE.body, color: COLORS.inkMuted }}>{line.label}</dt>
                <dd style={FIGURE}>{line.cell(sheet)}</dd>
              </div>
            ))}
            <div className="pt-3" style={{ borderTop: `1px solid ${COLORS.lineStrong}` }}>
              <dt className="sr-only">After all costs</dt>
              <dd><Net sheet={sheet} /></dd>
            </div>
          </dl>
        </li>
      ))}
    </ul>
  );
}

function Result({ listing, missingPriceText }: { listing: Priced; missingPriceText: string }) {
  const prices = pricesOf(listing);
  const columns = prices.flatMap<Column>(({ label, price }) => {
    const result = netSheet(price, listing.costs);
    return result.status === "ok" ? [{ label, sheet: result.sheet }] : [];
  });
  const missing = [...(prices.length === 0 ? [missingPriceText] : []), ...missingCosts(listing.costs)];
  if (missing.length > 0 || columns.length === 0) {
    return (
      <Notice title="Still needed for a net figure">
        <ul className="list-disc pl-5" style={{ ...TYPE.body, color: COLORS.ink }}>{missing.map((item) => <li key={item}>{item}</li>)}</ul>
      </Notice>
    );
  }
  const lines = linesOf(listing.costs);
  return (
    <>
      <div className="hidden sm:block"><NetTable columns={columns} lines={lines} /></div>
      <div className="sm:hidden"><NetCards columns={columns} lines={lines} /></div>
    </>
  );
}

interface NetSheetPanelProps {
  listing: Priced;
  onPatch: PatchCosts;
  /** What to enter when there is no price to start from. */
  missingPriceText?: string;
}

export default function NetSheetPanel({ listing, onPatch, missingPriceText = "A strategy price or a list price" }: NetSheetPanelProps) {
  return (
    <Card title="Seller net sheet" titleId="net-sheet-title" description="What your client would keep at each price, after the costs you enter.">
      <div className="flex flex-col gap-5">
        <div className="no-print grid sm:grid-cols-2 xl:grid-cols-4 gap-x-6 gap-y-5">
          {COST_FIELDS.map(({ key, label, hint, rule }) => (
            <AmountField
              key={key}
              label={label}
              hint={hint}
              rule={rule}
              value={listing.costs[key]}
              onCommit={(next) => onPatch((current) => ({ costs: { ...current.costs, [key]: next } }), `${COST_LABELS[key]} saved.`)}
            />
          ))}
        </div>
        <Result listing={listing} missingPriceText={missingPriceText} />
        {listing.costs.otherCosts === null && <p style={MUTED}>Other costs are blank and are left out of the net figure.</p>}
        <SourceNote>An estimate, not a settlement statement. Taxes due, credits and payoff interest are only included if you add them.</SourceNote>
      </div>
    </Card>
  );
}
