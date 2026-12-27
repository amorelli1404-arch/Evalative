"use client";

/** components/dashboard/today/ValuationsInProgress.tsx: the valuations not approved yet, each opening where the agent left off. */

import type { Client } from "../../../lib/clients";
import { valuationsInProgress, type Valuation } from "../../../lib/valuations";
import { Card, SecondaryButton } from "../cards";
import { EmptyState } from "../states";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { progressText, rangeText } from "../valuations/ValuationList";
import { Row } from "./RecentWork";
import type { TodayActions } from "./useTodayActions";

const SHOWN = 4;

interface ValuationsInProgressProps {
  valuations: readonly Valuation[];
  clients: readonly Client[];
  isSample: boolean;
  actions: TodayActions;
}

export default function ValuationsInProgress({ valuations, clients, isSample, actions }: ValuationsInProgressProps) {
  const open = valuationsInProgress(valuations);
  if (open.length === 0) {
    return (
      <Card headingLevel={2} titleId="valuations-title" title="Valuations in progress" action={valuations.length > 0 ? <TextAction className="no-print" onClick={() => actions.openValuation(null)}>All valuations</TextAction> : undefined}>
        <EmptyState title="Nothing in progress" action={<SecondaryButton size="md" onClick={actions.newValuation}>New valuation</SecondaryButton>}>
          A valuation you start waits here until you approve it.
        </EmptyState>
      </Card>
    );
  }
  return (
    <Card headingLevel={2} titleId="valuations-title" title="Valuations in progress" tag={isSample ? "Sample data" : undefined} action={<TextAction className="no-print" onClick={() => actions.openValuation(null)}>All valuations ({valuations.length})</TextAction>}>
      <ul>
        {open.slice(0, SHOWN).map((valuation) => (
          <Row
            key={valuation.id}
            onOpen={() => actions.openValuation(valuation.id)}
            title={valuation.property.address}
            details={[clients.find(({ id }) => id === valuation.clientId)?.name ?? "", progressText(valuation)]}
            aside={<span className="tabular-nums" style={{ ...TYPE.body, color: COLORS.ink }}>{rangeText(valuation)}</span>}
          />
        ))}
      </ul>
    </Card>
  );
}
