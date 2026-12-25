"use client";

/**
 * components/dashboard/home/AccountWidgets.tsx
 *
 * Dashboard sections about the account's properties: the yield ranking, what needs attention and recent evaluations. Everything shown is counted from real rows; where there is nothing
 * real to show, the section says what belongs there.
 */

import { formatPercent } from "../../../lib/chartScale";
import { isNotSwitchedOn } from "../../../lib/accountAccess";
import { RESEARCH_LABELS, rankOpportunities, recentResearch, type AccountInsight } from "../../../lib/dashboardHome";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { formatMoment } from "../../../lib/sourceMeta";
import { RetryButton } from "../AccountNotice";
import { Card } from "../cards";
import type { PanelProps } from "../PremiumDashboard";
import { EmptyState, ErrorState, Skeleton, StatusDot } from "../states";
import Term from "../Term";
import { COLORS, TYPE } from "../theme";
import { TextAction, formatSignedCurrency } from "../ui";
import { useDecisionJournalSource } from "../usePropertyData";

const INSIGHT_COLOR: Record<AccountInsight["tone"], string> = { risk: COLORS.clay, caution: COLORS.ochre, neutral: COLORS.slate };
const RULE = `1px solid ${COLORS.hairline}`;

export function Opportunities({ records, onOpen, onCompare }: { records: readonly PropertyRecord[]; onOpen: (id: string) => void; onCompare: () => void }) {
  const ranked = rankOpportunities(records);
  return (
    <Card titleId="opportunities-title" title="Your best rental yields" action={ranked.length > 0 ? <TextAction onClick={onCompare}>Compare all</TextAction> : undefined}>
      {ranked.length === 0 ? (
        <EmptyState title="Add a second property to rank them">
          Two or more properties with a rent and a value are ranked here by <Term term="grossYield">rental yield</Term>. Only properties you add are ranked; there is no outside listings feed.
        </EmptyState>
      ) : (
        <ol>
          {ranked.map((record, index) => (
            <li key={record.id} className="flex items-baseline gap-x-3 sm:gap-x-4 py-3" style={{ borderTop: RULE }}>
              <span className="w-4 shrink-0" style={{ ...TYPE.figure, color: COLORS.inkFaint }}>{index + 1}</span>
              <span className="flex-1 min-w-0 break-words"><button type="button" onClick={() => onOpen(record.id)} className="ws-link text-left" style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}>{record.title}</button></span>
              <span style={{ ...TYPE.figure, color: COLORS.ink }}>{formatPercent(record.grossYieldPercent)}</span>
              <span className="text-right whitespace-nowrap min-w-[84px]" style={{ ...TYPE.figure, color: record.monthlyCashFlow === null ? COLORS.inkFaint : record.monthlyCashFlow < 0 ? COLORS.clay : COLORS.moss }}>
                {record.monthlyCashFlow === null ? "No cash flow" : `${formatSignedCurrency(record.monthlyCashFlow)}/mo`}
              </span>
            </li>
          ))}
        </ol>
      )}
      {ranked.length > 0 && <p className="mt-3" style={{ ...TYPE.body, lineHeight: 1.4, color: COLORS.inkMuted }}>By <Term term="grossYield">return before costs</Term>, among your own properties. A ranking, not a recommendation.</p>}
    </Card>
  );
}

export function Attention({ insights, onNavigate }: { insights: AccountInsight[]; onNavigate: PanelProps["onNavigate"] }) {
  return (
    <Card titleId="attention-title" title="What needs your attention">
      {insights.length === 0 ? (
        <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>Nothing right now. Triggered alerts, failed updates and properties running at a loss are listed here.</p>
      ) : (
        <ul>
          {insights.map((insight) => (
            <li key={insight.id} className="flex items-baseline gap-3 py-3" style={{ borderTop: RULE }}>
              <StatusDot color={INSIGHT_COLOR[insight.tone]} className="translate-y-[-2px]" />
              <span className="flex-1" style={{ ...TYPE.body, color: COLORS.ink }}>{insight.text}</span>
              <TextAction onClick={() => onNavigate(insight.target)}>{insight.actionLabel}</TextAction>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function Research({ onNavigate, hasProperty }: { onNavigate: PanelProps["onNavigate"]; hasProperty: boolean }) {
  const journal = useDecisionJournalSource();
  // Example entries are for the sample analysis; this screen lists real research only.
  const entries = journal.source === "live" && journal.data ? recentResearch(journal.data) : [];
  return (
    <Card titleId="research-title" title="Your latest evaluations" action={entries.length > 0 ? <TextAction onClick={() => onNavigate("alerts")}>Full history</TextAction> : undefined}>
      {journal.isLoading ? (
        <Skeleton label="Loading your evaluations" variant="rows" rows={3} />
      ) : journal.source === "live" && journal.error && !isNotSwitchedOn(journal.error) ? (
        <ErrorState message="Your evaluation history could not be loaded right now." actions={<RetryButton onRetry={journal.refresh} />} />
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
            <li key={entry.id} className="py-3" style={{ borderTop: RULE }}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span style={{ ...TYPE.eyebrow, color: COLORS.inkMuted }}>{RESEARCH_LABELS[entry.scenario_type]}</span>
                <span style={{ ...TYPE.source, color: COLORS.inkFaint }}>{formatMoment(entry.shown_at) ?? "Date not recorded"}</span>
              </div>
              <p className="mt-1" style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}>{entry.card_verdict_line}</p>
              <p style={{ ...TYPE.body, color: COLORS.inkMuted }}>{entry.card_number_line}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
