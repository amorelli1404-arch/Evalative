"use client";

/**
 * components/dashboard/home/AccountWidgets.tsx
 *
 * Dashboard sections about the account's properties: the first-run screen,
 * the yield ranking, what needs attention, recent evaluations and the local
 * market. Everything shown is counted from real rows; where there is nothing
 * real to show, the section says what belongs there.
 */

import type { ReactNode } from "react";
import type { ValuationReport } from "../../../lib/api/client";
import { formatPercent, formatSignedPercent } from "../../../lib/chartScale";
import { RESEARCH_LABELS, rankOpportunities, recentResearch, type AccountInsight } from "../../../lib/dashboardHome";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { formatAsOf } from "../../../lib/sourceMeta";
import { Reveal } from "../motion";
import type { PanelProps } from "../PremiumDashboard";
import { EmptyState, ErrorState, Skeleton, SourceLine, StatusDot, UnavailableState } from "../states";
import Term from "../Term";
import { COLORS, TYPE } from "../theme";
import { Eyebrow, SectionHeader, TextAction, formatCurrency, formatSignedCurrency } from "../ui";
import { useDecisionJournalSource, useValuationReportSource } from "../usePropertyData";

const INSIGHT_COLOR: Record<AccountInsight["tone"], string> = { risk: COLORS.clay, caution: COLORS.ochre, neutral: COLORS.slate };
const RULE = `1px solid ${COLORS.hairline}`;

export function FirstRun({ onExplore, onUseOwnFigures, children }: { onExplore: () => void; onUseOwnFigures: () => void; children: ReactNode }) {
  return (
    <section aria-labelledby="first-run-title" className="grid lg:grid-cols-12 gap-4">
      <Reveal className="lg:col-span-8 ws-panel p-6 md:p-8" index={0}>
          <Eyebrow>Your first property</Eyebrow>
          <h3 id="first-run-title" style={{ ...TYPE.sectionTitle, color: COLORS.ink }}>Start with an address</h3>
          <p className="mt-2 mb-6 max-w-xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
            Add a US property and this screen fills with its valuation, rental return and risk. Nothing is shown here until it is real.
          </p>
          {children}
      </Reveal>
      <Reveal className="lg:col-span-4 ws-panel p-6 md:p-8 flex flex-col" index={1}>
        <Eyebrow>No address yet?</Eyebrow>
        <p style={{ ...TYPE.subTitle, color: COLORS.ink }}>See a complete analysis first</p>
        <p className="mt-2 mb-6" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
          The sample property walks through the verdict, comparables, cash flow and risks using illustrative figures you can change. Every figure is labelled as sample data.
        </p>
        <ul className="mb-6 flex flex-col gap-2.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          {["Verdict: Buy, Investigate or Pass", "Value range against comparables", "Cash flow, yield and risk", "5- and 10-year projections"].map((line) => (
            <li key={line} className="flex items-center gap-2.5"><span aria-hidden="true" style={{ width: 4, height: 4, backgroundColor: COLORS.accent, borderRadius: 1 }} />{line}</li>
          ))}
        </ul>
        <span className="mt-auto flex flex-wrap gap-x-6 gap-y-2">
          <TextAction onClick={onExplore}>Explore the sample analysis</TextAction>
          <TextAction onClick={onUseOwnFigures}>Save a property with your own figures</TextAction>
        </span>
      </Reveal>
    </section>
  );
}

export function Opportunities({ records, onOpen, onCompare }: { records: readonly PropertyRecord[]; onOpen: (id: string) => void; onCompare: () => void }) {
  const ranked = rankOpportunities(records);
  return (
    <section aria-labelledby="opportunities-title">
      <SectionHeader id="opportunities-title" eyebrow="Opportunities" title="Your best rental yields" action={ranked.length > 0 ? <TextAction onClick={onCompare}>Compare all</TextAction> : undefined} />
      {ranked.length === 0 ? (
        <EmptyState title="Add a second property to rank them">
          Two or more properties with a rent and a value are ranked here by <Term term="grossYield">rental yield</Term>. Only properties you add are ranked; there is no outside listings feed.
        </EmptyState>
      ) : (
        <ol>
          {ranked.map((record, index) => (
            <li key={record.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3.5" style={{ borderTop: RULE }}>
              <span className="w-4" style={{ ...TYPE.figure, color: COLORS.inkFaint }}>{index + 1}</span>
              <span className="flex-1 min-w-[140px]"><button type="button" onClick={() => onOpen(record.id)} className="ws-link text-left" style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}>{record.title}</button></span>
              <span style={{ ...TYPE.figure, color: COLORS.ink }}>{formatPercent(record.grossYieldPercent)}</span>
              <span className="text-right min-w-[92px]" style={{ ...TYPE.figure, color: record.monthlyCashFlow === null ? COLORS.inkFaint : record.monthlyCashFlow < 0 ? COLORS.clay : COLORS.moss }}>
                {record.monthlyCashFlow === null ? "No cash flow" : `${formatSignedCurrency(record.monthlyCashFlow)}/mo`}
              </span>
            </li>
          ))}
        </ol>
      )}
      {ranked.length > 0 && <p className="mt-3" style={{ ...TYPE.source, color: COLORS.inkMuted }}>By <Term term="grossYield">gross rental yield</Term>, among your own properties. A ranking, not a recommendation.</p>}
    </section>
  );
}

export function Attention({ insights, onNavigate }: { insights: AccountInsight[]; onNavigate: PanelProps["onNavigate"] }) {
  return (
    <section aria-labelledby="attention-title">
      <SectionHeader id="attention-title" eyebrow="Insights" title="What needs your attention" />
      {insights.length === 0 ? (
        <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>Nothing right now. Triggered alerts, failed syncs and properties running at a loss are listed here.</p>
      ) : (
        <ul>
          {insights.map((insight) => (
            <li key={insight.id} className="flex items-baseline gap-3 py-3.5" style={{ borderTop: RULE }}>
              <StatusDot color={INSIGHT_COLOR[insight.tone]} className="translate-y-[-2px]" />
              <span className="flex-1" style={{ ...TYPE.body, color: COLORS.ink }}>{insight.text}</span>
              <TextAction onClick={() => onNavigate(insight.target)}>{insight.actionLabel}</TextAction>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Research({ onNavigate, hasProperty }: { onNavigate: PanelProps["onNavigate"]; hasProperty: boolean }) {
  const journal = useDecisionJournalSource();
  // Example entries are for the sample analysis; this screen lists real research only.
  const entries = journal.source === "live" && journal.data ? recentResearch(journal.data) : [];
  return (
    <section aria-labelledby="research-title">
      <SectionHeader id="research-title" eyebrow="Recent research" title="Your latest evaluations" action={entries.length > 0 ? <TextAction onClick={() => onNavigate("alerts")}>Full history</TextAction> : undefined} />
      {journal.isLoading ? (
        <Skeleton label="Loading your evaluations" variant="rows" rows={3} />
      ) : journal.source === "live" && journal.error ? (
        <ErrorState message="Your evaluation history could not be loaded right now." onRetry={() => { void journal.refresh(); }} />
      ) : entries.length === 0 ? (
        <EmptyState
          title="Evaluations you run are kept here"
          action={hasProperty ? <TextAction onClick={() => onNavigate("evaluate")}>Run an evaluation</TextAction> : undefined}
        >
          {hasProperty ? "Put a question to the open property, such as renovate, refinance, or sell or rent, and the answer is saved with its date." : "Open one of your properties to see the evaluations run on it."}
        </EmptyState>
      ) : (
        <ul>
          {entries.map((entry) => (
            <li key={entry.id} className="py-3.5" style={{ borderTop: RULE }}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span style={{ ...TYPE.eyebrow, color: COLORS.inkMuted }}>{RESEARCH_LABELS[entry.scenario_type]}</span>
                <span style={{ ...TYPE.source, color: COLORS.inkFaint }}>{formatAsOf(entry.shown_at) ?? "Date not recorded"}</span>
              </div>
              <p className="mt-1" style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}>{entry.card_verdict_line}</p>
              <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{entry.card_number_line}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type MarketConditions = NonNullable<ValuationReport["market_conditions"]>;

function MarketFigure({ label, value, change }: { label: string; value: string; change: number | null }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3.5" style={{ borderTop: RULE }}>
      <dt style={{ ...TYPE.body, color: COLORS.inkMuted }}>{label}</dt>
      <dd className="text-right">
        <span style={{ ...TYPE.figure, fontWeight: 600, color: COLORS.ink }}>{value}</span>
        <span className="ml-2.5" style={{ ...TYPE.figure, fontSize: "12px", color: COLORS.inkMuted }}>
          {change === null ? "no yearly change reported" : `${formatSignedPercent(change)} on a year ago`}
        </span>
      </dd>
    </div>
  );
}

function MarketRows({ market }: { market: MarketConditions }) {
  const count = (value: number | null) => (value === null ? "Not reported" : Math.round(value).toLocaleString("en-US"));
  return (
    <>
      <dl>
        <MarketFigure label="Median asking price" value={market.median_listing_price === null ? "Not reported" : formatCurrency(market.median_listing_price)} change={market.median_listing_price_yoy_pct} />
        <MarketFigure label="Homes for sale" value={count(market.active_listing_count)} change={market.active_listing_count_yoy_pct} />
        <MarketFigure label="Median days on market" value={count(market.median_days_on_market)} change={market.median_days_on_market_yoy_pct} />
      </dl>
      <SourceLine className="mt-3" source={market.attribution} asOf={market.as_of_month} limitation={market.low_sample_warning ? "Few listings in this ZIP code, so these move a lot month to month" : null} />
    </>
  );
}

export function Market({ onNavigate, isSynced }: { onNavigate: PanelProps["onNavigate"]; isSynced: boolean }) {
  const report = useValuationReportSource();
  const market = report.source === "live" ? report.data?.market_conditions ?? null : null;
  return (
    <section aria-labelledby="market-title">
      <SectionHeader
        id="market-title"
        eyebrow="Market movements"
        title={market ? `Around ZIP code ${market.zip_code}` : "The market around your property"}
        action={market ? <TextAction onClick={() => onNavigate("market_intelligence")}>Local market</TextAction> : undefined}
      />
      {report.isLoading ? (
        <Skeleton label="Loading local market figures" variant="rows" rows={3} />
      ) : market ? (
        <MarketRows market={market} />
      ) : (
        <UnavailableState what="Local market figures">
          {isSynced
            ? "No listing figures were returned for this property's ZIP code. Nothing is shown in their place."
            : "These come from listing data for the ZIP code of a synced property. With none open, nothing is shown rather than national figures that say little about one street."}
        </UnavailableState>
      )}
    </section>
  );
}
