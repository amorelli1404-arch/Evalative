"use client";

/** components/dashboard/today/TopOpportunities.tsx: the first of the opportunities (homeOpportunities.ts), those given to the person signed in before the others. All of them, with their rules, are on Opportunities (OpportunitiesView.tsx). */

import { isGivenTo } from "../../../lib/opportunityDecisions";
import { useAgency } from "../agency/AgencyProvider";
import { useCanBeElsewhere } from "../agency/useWorkScope";
import { Card } from "../cards";
import { dayText } from "../listings/listingText";
import { useOpenOpportunity } from "../opportunities/useOpportunities";
import type { PanelProps } from "../PremiumDashboard";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import type { HomeOpportunities } from "./homeOpportunities";

interface TopOpportunitiesProps extends Pick<PanelProps, "onNavigate"> {
  opportunities: HomeOpportunities;
  myId: string | null;
}

export default function TopOpportunities({ opportunities: { rows, total }, myId, onNavigate }: TopOpportunitiesProps) {
  const { isSample } = useAgency();
  const open = useOpenOpportunity(onNavigate);
  // An ended listing is checked on Opportunities first: a colleague may work on that home.
  const canBeElsewhere = useCanBeElsewhere();
  if (rows.length === 0) return null;
  return (
    <Card
      headingLevel={2} titleId="opportunities-title" title="Opportunities" tag={isSample ? "Sample data" : undefined}
      action={<TextAction className="no-print" onClick={() => onNavigate("opportunities")}>{total > rows.length ? `All ${total} opportunities` : "All opportunities"}</TextAction>}
    >
      <ul>
        {rows.map(({ label, item: { id, kind, property, evidence, source, asOf, assignee, target, reminder } }) => (
          <li key={id} className="-mx-2" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
            <button type="button" onClick={() => (reminder === undefined && !(kind === "ended" && canBeElsewhere) ? open(target) : onNavigate("opportunities"))} className="ws-row grid min-h-[44px] w-full gap-x-6 px-2 py-2.5 text-left md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <span className="min-w-0">
                <span className="block break-words" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{reminder?.clientName ?? property}</span>
                <span className="block" style={{ ...TYPE.body, color: COLORS.accent }}>{label}</span>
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
