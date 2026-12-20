"use client";

/**
 * components/dashboard/DashboardHome.tsx
 *
 * The first screen: the properties being analysed, which of them the
 * numbers favour, what was researched last, what needs attention and the
 * local market around the open property. Everything shown is counted from
 * the account's real rows. Where there is nothing real to show, the space
 * says what belongs there (or that no source exists) instead of filling in.
 */

import { accountInsights, rankOpportunities, recentResearch, RESEARCH_LABELS, type AccountInsight } from "../../lib/dashboardHome";
import { formatPercent, formatSignedPercent } from "../../lib/chartScale";
import { buildPropertyList, type PropertyListRow } from "../../lib/propertyList";
import { formatAsOf } from "../../lib/sourceMeta";
import type { PortfolioSummary, ValuationReport } from "../../lib/api/client";
import { useConnectedProperty } from "./AssumptionsContext";
import ConnectPropertyCard, { ADDRESS_INPUT_ID } from "./ConnectPropertyCard";
import { PropertyTable } from "./MyProperties";
import { EmptyState, ErrorState, Skeleton, SkeletonShape, SourceLine, StatusDot, UnavailableState } from "./states";
import Term from "./Term";
import { COLORS, SPACE, TYPE } from "./theme";
import { Eyebrow, PrimaryButton, SectionHeader, TextAction, formatCurrency, formatEstimate, formatSignedCurrency } from "./ui";
import { useAlertsSource, useDecisionJournalSource, usePortfolioSource, usePropertiesSource, useValuationReportSource } from "./usePropertyData";
import type { PanelProps } from "./PremiumDashboard";

const INSIGHT_COLOR: Record<AccountInsight["tone"], string> = { risk: COLORS.clay, caution: COLORS.ochre, neutral: COLORS.slate };
const RULE = `1px solid ${COLORS.hairline}`;

function Total({ label, value, note }: { label: React.ReactNode; value: string; note?: string }) {
  return (
    <div className="py-5 sm:px-6 first:pl-0">
      <dt style={{ ...TYPE.eyebrow, color: COLORS.inkMuted }}>{label}</dt>
      <dd className="mt-2" style={{ ...TYPE.figureLarge, color: COLORS.ink }}>{value}</dd>
      {note && <dd className="mt-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{note}</dd>}
    </div>
  );
}

/** "From 2 of 3 properties" when a total leaves some out; nothing when it covers them all. */
function coverage(count: number, total: number): string | undefined {
  return count < total ? `From ${count} of ${total} properties` : undefined;
}

function Totals({ portfolio }: { portfolio: PortfolioSummary }) {
  const total = portfolio.properties.length;
  const money = (value: number | null, format: (value: number) => string) => (value === null ? "Not available" : format(value));
  return (
    <dl className="grid grid-cols-2 lg:grid-cols-4 sm:divide-x" style={{ borderTop: RULE, borderBottom: RULE, borderColor: COLORS.hairline }}>
      <Total label="Properties" value={String(total)} note={total === 1 ? "One saved property" : undefined} />
      <Total label="Estimated value" value={money(portfolio.total_portfolio_value, formatEstimate)} note={coverage(portfolio.total_portfolio_value_property_count, total)} />
      <Total label="Cash flow / month" value={money(portfolio.total_monthly_net_cash_flow, formatSignedCurrency)} note={coverage(portfolio.total_monthly_net_cash_flow_property_count, total)} />
      <Total label={<>Estimated <Term term="equity">equity</Term></>} value={money(portfolio.total_estimated_equity, formatEstimate)} note={coverage(portfolio.total_estimated_equity_property_count, total)} />
    </dl>
  );
}

function FirstRun({ onExplore, children }: { onExplore: () => void; children: React.ReactNode }) {
  return (
    <section aria-labelledby="first-run-title" className={SPACE.split} style={{ borderTop: RULE, paddingTop: "2.5rem" }}>
      <div className="lg:col-span-7">
        <h3 id="first-run-title" style={{ ...TYPE.sectionTitle, color: COLORS.ink }}>Start with an address</h3>
        <p className="mt-2 mb-6 max-w-xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
          Add a US property and this screen fills with its valuation, rental return and risk. Nothing is shown here until it is real.
        </p>
        {children}
      </div>
      <div className="lg:col-span-5 lg:pl-10" style={{ borderLeft: RULE }}>
        <Eyebrow>No address yet?</Eyebrow>
        <p style={{ ...TYPE.subTitle, color: COLORS.ink }}>See a complete analysis first</p>
        <p className="mt-2 mb-4" style={{ ...TYPE.body, color: COLORS.inkMuted }}>
          The sample property walks through the verdict, comparables, cash flow and risks using illustrative figures you can change. Every figure is labelled as sample data.
        </p>
        <TextAction onClick={onExplore}>Explore the sample analysis</TextAction>
      </div>
    </section>
  );
}

function Opportunities({ portfolio, onOpen, onCompare }: { portfolio: PortfolioSummary | null; onOpen: (id: string) => void; onCompare: () => void }) {
  const ranked = portfolio ? rankOpportunities(portfolio.properties) : [];
  return (
    <section aria-labelledby="opportunities-title">
      <SectionHeader id="opportunities-title" eyebrow="Opportunities" title="Which of your properties the numbers favour" action={ranked.length > 0 ? <TextAction onClick={onCompare}>Compare all</TextAction> : undefined} />
      {ranked.length === 0 ? (
        <EmptyState title="Add a second property to rank them">
          Once two or more of your properties have synced, they are ranked here by <Term term="grossYield">rental yield</Term>. Only properties you add are ranked; there is no outside listings feed.
        </EmptyState>
      ) : (
        <ol>
          {ranked.map((row, index) => (
            <li key={row.id} className="grid grid-cols-12 items-baseline gap-x-4 py-3.5" style={{ borderTop: RULE }}>
              <span className="col-span-1" style={{ ...TYPE.figure, color: COLORS.inkFaint }}>{index + 1}</span>
              <span className="col-span-11 sm:col-span-6 min-w-0">
                <button type="button" onClick={() => onOpen(row.id)} className="ws-link text-left" style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}>{row.address}</button>
              </span>
              <span className="col-start-2 col-span-5 sm:col-start-auto sm:col-span-2 sm:text-right" style={{ ...TYPE.figure, color: COLORS.ink }}>
                {formatPercent(row.grossYieldPercent)} <span style={{ color: COLORS.inkMuted }}><Term term="grossYield">yield</Term></span>
              </span>
              <span className="col-span-6 sm:col-span-3 text-right" style={{ ...TYPE.figure, color: row.monthlyCashFlow === null ? COLORS.inkFaint : row.monthlyCashFlow < 0 ? COLORS.clay : COLORS.moss }}>
                {row.monthlyCashFlow === null ? "No cash-flow figure" : `${formatSignedCurrency(row.monthlyCashFlow)}/mo`}
              </span>
            </li>
          ))}
        </ol>
      )}
      {ranked.length > 0 && <p className="mt-3" style={{ ...TYPE.source, color: COLORS.inkMuted }}>Ranked by <Term term="grossYield">gross rental yield</Term> among your own synced properties. A ranking, not a recommendation.</p>}
    </section>
  );
}

function Attention({ insights, onNavigate }: { insights: AccountInsight[]; onNavigate: PanelProps["onNavigate"] }) {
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

function Research({ onNavigate, hasProperty }: { onNavigate: PanelProps["onNavigate"]; hasProperty: boolean }) {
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

function Market({ onNavigate, isSynced }: { onNavigate: PanelProps["onNavigate"]; isSynced: boolean }) {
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

export default function DashboardHome({ onNavigate }: PanelProps) {
  const connectedProperty = useConnectedProperty();
  const properties = usePropertiesSource();
  const portfolio = usePortfolioSource();
  const alerts = useAlertsSource();

  const saved = properties.liveProperties ?? [];
  const livePortfolio = portfolio.source === "live" && portfolio.data ? portfolio.data : null;
  const liveAlerts = alerts.source === "live" && alerts.data ? alerts.data : [];
  const rows = buildPropertyList({ properties: saved, portfolio: livePortfolio, activePropertyId: connectedProperty.propertyId, includeSample: false });
  const insights = accountInsights(livePortfolio ? livePortfolio.properties : [], liveAlerts);
  const isListUnavailable = properties.liveProperties === undefined && Boolean(properties.liveError);
  const isFirstRun = !properties.isLoading && !isListUnavailable && saved.length === 0;
  const isSynced = connectedProperty.property?.data_sync_status === "synced";

  const openProperty = (id: string) => {
    connectedProperty.open(id);
    onNavigate("overview");
  };
  const openRow = (row: PropertyListRow) => {
    if (row.id !== null) openProperty(row.id);
  };
  const exploreSample = () => {
    connectedProperty.disconnect();
    onNavigate("overview");
  };
  const focusAddress = () => document.getElementById(ADDRESS_INPUT_ID)?.focus();

  return (
    <div className={SPACE.view}>
      <SectionHeader
        className=""
        level="view"
        eyebrow="Dashboard"
        title="Your property research"
        description="Every property you are analysing, which the numbers favour and what has changed."
        action={!isFirstRun && !isListUnavailable && !properties.isLoading && <span className="no-print"><PrimaryButton onClick={focusAddress}>Add a property</PrimaryButton></span>}
      />

      {properties.isLoading ? (
        <Skeleton label="Loading your properties">
          <SkeletonShape variant="strip" columns={4} />
          <SkeletonShape variant="table" rows={3} columns={5} />
        </Skeleton>
      ) : isListUnavailable ? (
        <>
          <ErrorState message="Your saved properties could not be loaded right now." onRetry={() => { void properties.refresh(); void portfolio.refresh(); }} />
          <FirstRun onExplore={exploreSample}><ConnectPropertyCard connectedProperty={connectedProperty} /></FirstRun>
        </>
      ) : isFirstRun ? (
        <FirstRun onExplore={exploreSample}><ConnectPropertyCard connectedProperty={connectedProperty} /></FirstRun>
      ) : (
        <>
          {livePortfolio && livePortfolio.properties.length > 0 && <Totals portfolio={livePortfolio} />}
          <section aria-labelledby="analysed-title">
            <SectionHeader id="analysed-title" eyebrow="Properties" title="Being analysed" action={<TextAction onClick={() => onNavigate("properties")}>Manage properties</TextAction>} />
            <PropertyTable rows={rows} onOpen={openRow} />
          </section>
          <div className={SPACE.split}>
            <div className="lg:col-span-7"><Opportunities portfolio={livePortfolio} onOpen={openProperty} onCompare={() => onNavigate("compare")} /></div>
            <div className="lg:col-span-5"><Attention insights={insights} onNavigate={onNavigate} /></div>
          </div>
          <div className={SPACE.split}>
            <div className="lg:col-span-7"><Research onNavigate={onNavigate} hasProperty={connectedProperty.propertyId !== null} /></div>
            <div className="lg:col-span-5"><Market onNavigate={onNavigate} isSynced={isSynced} /></div>
          </div>
          <section aria-label="Add a property" style={{ borderTop: RULE, paddingTop: "2.5rem" }}>
            <ConnectPropertyCard connectedProperty={connectedProperty} />
          </section>
        </>
      )}
    </div>
  );
}
