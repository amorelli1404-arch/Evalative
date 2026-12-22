"use client";

/**
 * components/dashboard/projects/ProjectQuotes.tsx
 *
 * The contractor quotes the user has collected for a project, and the same
 * quotes beside each other. It shows how the amounts differ and says when
 * they may not cover the same work. It never picks one.
 */

import { useState } from "react";
import { PROJECT_LIMITS, compareQuotes, emptyQuote, patchEntry, withoutEntry, type Quote, type QuoteComparison, type QuoteRow } from "../../../lib/renovationProjects";
import { formatAsOf } from "../../../lib/sourceMeta";
import { Card, SecondaryButton } from "../cards";
import { Warning } from "../kitchen/controls";
import { COLORS, TYPE } from "../theme";
import { DataTable, formatCurrency, formatSignedCurrency, type DataTableColumn } from "../ui";
import type { ProjectSectionProps } from "./ProjectDetail";
import { DateField, MoneyField, Note, RemoveAction, TextArea, TextField, useFocusAfterRemove } from "./fields";
import { newId } from "./useRenovationProjects";

const RULE = `1px solid ${COLORS.hairline}`;
const nameOf = (quote: Quote): string => quote.contractor.trim() || "Unnamed contractor";
const isBlank = (quote: Quote): boolean => quote.contractor.trim() === "" && quote.amount === null && quote.quotedOn === null && quote.validUntil === null && quote.includes.trim() === "" && quote.excludes.trim() === "";
const difference = (value: number | null, same: string): string => (value === null ? "Not known" : value === 0 ? same : formatSignedCurrency(value));

const COLUMNS: DataTableColumn<QuoteRow>[] = [
  { key: "contractor", label: "Contractor", isRowHeader: true, cell: ({ quote }) => nameOf(quote) },
  { key: "amount", label: "Amount", isNumeric: true, color: COLORS.ink, cell: ({ quote }) => (quote.amount === null ? "Not entered" : formatCurrency(quote.amount)) },
  { key: "lowest", label: "From the lowest", isNumeric: true, cell: (row) => difference(row.fromLowest, "Lowest") },
  { key: "estimate", label: "From your estimate", isNumeric: true, cell: (row) => difference(row.fromEstimate, "Same") },
  { key: "budget", label: "From your budget", isNumeric: true, cell: (row) => difference(row.fromBudget, "Same") },
  { key: "valid", label: "Good until", cell: ({ quote, isExpired }) => <span style={{ color: isExpired ? COLORS.ochre : COLORS.inkMuted }}>{isExpired ? `Expired ${formatAsOf(quote.validUntil)}` : formatAsOf(quote.validUntil) ?? "Not entered"}</span> },
  { key: "includes", label: "Includes", cell: ({ quote }) => <span style={{ color: COLORS.inkMuted }}>{quote.includes.trim() || "Not noted"}</span> },
  { key: "excludes", label: "Excludes", cell: ({ quote }) => <span style={{ color: COLORS.inkMuted }}>{quote.excludes.trim() || "Not noted"}</span> },
];

const SCOPE_WARNING: Partial<Record<QuoteComparison["scope"], string>> = {
  differ: "Your notes show different work in these quotes, so the amounts are not like for like. Ask each contractor to price the same list.",
  unstated: "At least one quote has no note of what it covers, so it cannot be told whether the amounts are for the same work.",
};

function Comparison({ comparison, isEstimatePartial }: { comparison: QuoteComparison; isEstimatePartial: boolean }) {
  const warning = SCOPE_WARNING[comparison.scope];
  return (
    <div className="mt-6 flex flex-col gap-3">
      {warning && <Warning>{warning}</Warning>}
      {comparison.isLowestExpired && <Warning>The lowest amount is from a quote that has expired. Ask whether it still stands.</Warning>}
      <DataTable caption="Contractor quotes side by side" columns={COLUMNS} rows={comparison.rows} rowKey={(row) => row.quote.id} mobile="stack" />
      {isEstimatePartial && <Note>Some items have no estimate, so the difference from your estimate is not complete.</Note>}
      <Note>The differences compare each quote with your estimate and budget for the whole project. No quote is recommended here. A lower price can leave work out. Check the scope, the license, the insurance and references too.</Note>
    </div>
  );
}

function QuoteEditor({ quote, isNew, onChange, onRemove }: { quote: Quote; isNew: boolean; onChange: (change: Partial<Omit<Quote, "id">>) => void; onRemove: () => void }) {
  const isOutOfOrder = quote.quotedOn !== null && quote.validUntil !== null && quote.validUntil < quote.quotedOn;
  return (
    <li className="py-4" style={{ borderTop: RULE }}>
      <div role="group" aria-label={nameOf(quote)} className="grid gap-3">
        <div className="grid grid-cols-2 lg:grid-cols-[minmax(0,1fr)_8rem_10.5rem_10.5rem] gap-3 items-start">
          <div className="col-span-2 md:col-span-1"><TextField label="Contractor" value={quote.contractor} maxLength={PROJECT_LIMITS.label} autoFocus={isNew} onChange={(contractor) => onChange({ contractor })} /></div>
          <div className="col-span-2 md:col-span-1"><MoneyField label="Amount" value={quote.amount} onChange={(amount) => onChange({ amount })} /></div>
          <DateField label="Dated" value={quote.quotedOn} onChange={(quotedOn) => onChange({ quotedOn })} />
          <DateField label="Valid until" value={quote.validUntil} onChange={(validUntil) => onChange({ validUntil })} />
        </div>
        {isOutOfOrder && <Note tone="caution">This quote runs out before its own date. Check the two dates.</Note>}
        <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-3 items-end">
          <TextArea label="Includes" value={quote.includes} maxLength={PROJECT_LIMITS.scopeNote} placeholder="Demolition, tile, labor" onChange={(includes) => onChange({ includes })} />
          <TextArea label="Excludes" value={quote.excludes} maxLength={PROJECT_LIMITS.scopeNote} placeholder="Permits, fixtures" onChange={(excludes) => onChange({ excludes })} />
          <RemoveAction what={`the quote from ${nameOf(quote)}`} isEmpty={isBlank(quote)} onRemove={onRemove} />
        </div>
      </div>
    </li>
  );
}

export default function ProjectQuotes({ project, today, onChange }: ProjectSectionProps) {
  const [addedId, setAddedId] = useState<string | null>(null);
  const { addRef, focusAdd } = useFocusAfterRemove();
  const { quotes, items } = project;
  const comparison = compareQuotes(project, today);
  const isFull = quotes.length >= PROJECT_LIMITS.quotes;

  const add = () => {
    const id = newId();
    setAddedId(id);
    onChange({ quotes: [...quotes, emptyQuote(id)] });
  };
  const remove = (id: string) => {
    focusAdd();
    onChange({ quotes: withoutEntry(quotes, id) });
  };

  return (
    <Card title="Contractor quotes" titleId="project-quotes" description="Enter the quotes you have been given to see them side by side. Separate the parts of each scope with commas, using the same words.">
      {quotes.length > 0 ? (
        <ul>
          {quotes.map((quote) => (
            <QuoteEditor key={quote.id} quote={quote} isNew={quote.id === addedId} onChange={(change) => onChange({ quotes: patchEntry(quotes, quote.id, change) })} onRemove={() => remove(quote.id)} />
          ))}
        </ul>
      ) : (
        <p className="mb-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>No quotes entered yet.</p>
      )}
      <div ref={addRef}>
        {isFull ? <Note>A project holds up to {PROJECT_LIMITS.quotes} quotes.</Note> : <SecondaryButton onClick={add}>Add a quote</SecondaryButton>}
      </div>
      {comparison.pricedCount > 0 && <Comparison comparison={comparison} isEstimatePartial={items.some((item) => item.estimated !== null) && items.some((item) => item.estimated === null)} />}
    </Card>
  );
}
