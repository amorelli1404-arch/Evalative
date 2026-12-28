"use client";

/** components/dashboard/today/TopOpportunities.tsx: the first five opportunities, those given to the person signed in before the others. All of them, with their rules, are on Opportunities (OpportunitiesView.tsx). */

import { OPPORTUNITY_RULES } from "../../../lib/agencyOpportunities";
import { isGivenTo, theirsFirst } from "../../../lib/opportunityDecisions";
import { useAgency } from "../agency/AgencyProvider";
import { Card } from "../cards";
import { dayText } from "../listings/listingText";
import { useMyId, useOpenOpportunity, useOpportunities } from "../opportunities/useOpportunities";
import type { PanelProps } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";

const SHOWN = 5;

export default function TopOpportunities({ today, onNavigate }: { today: string } & Pick<PanelProps, "onNavigate">) {
  const { isSample } = useAgency();
  const myId = useMyId();
  const items = theirsFirst(useOpportunities(today).items.filter(({ isDismissed }) => !isDismissed), myId);
  const open = useOpenOpportunity(onNavigate);
  if (items.length === 0) return null;
  return (
    <Card
      headingLevel={2} titleId="opportunities-title" title="Opportunities" tag={isSample ? "Sample data" : undefined}
      action={<TextAction className="no-print" onClick={() => onNavigate("opportunities")}>{items.length > SHOWN ? `All ${items.length} opportunities` : "All opportunities"}</TextAction>}
    >
      <ul>
        {items.slice(0, SHOWN).map(({ id, kind, property, evidence, source, asOf, assignee, target }) => (
          <li key={id} className="-mx-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <button type="button" onClick={() => open(target)} className="ws-row grid min-h-[44px] w-full gap-x-6 px-2 py-2.5 text-left md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <span className="min-w-0">
                <span className="block break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{property}</span>
                <span className="block" style={{ ...TYPE.body, color: COLORS.accent }}>{OPPORTUNITY_RULES[kind].label}</span>
              </span>
              <span className="min-w-0">
                <span className="block break-words" style={{ ...TYPE.body, color: COLORS.ink }}>{evidence}</span>
                <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{source || "Source not named"}, {dayText(asOf)}{assignee === null ? "" : `. Assigned to ${isGivenTo(assignee, myId) ? "you" : assignee.name}`}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
