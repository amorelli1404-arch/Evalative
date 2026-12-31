"use client";

/**
 * components/dashboard/performance/CommissionReceived.tsx
 *
 * The commission received on closed deals in a period and the one before,
 * from the same records and calculation as the Agent profit page. The service
 * sends them to owners only.
 */

import { useMemo } from "react";
import { describeSyncError } from "../../../lib/agency/sharedSession";
import { useProfit } from "../../../lib/api/hooks";
import { profitBook, profitReport } from "../../../lib/profit/agentProfit";
import type { Period } from "../../../lib/profit/periods";
import { ESTIMATE_NOTE, type AgentRef } from "../../../lib/profit/types";
import { Card, StatGrid, StatTile } from "../cards";
import { commissionReceived, commissionText, notCountedText } from "../profit/profitText";
import { ErrorState, LoadingState } from "../states";
import { SourceNote, TextAction } from "../ui";

interface CommissionReceivedProps {
  agencyId: string | null;
  team: readonly AgentRef[];
  period: Period;
  previous: Period;
  today: string;
  onOpenProfit: () => void;
}

export default function CommissionReceived({ agencyId, team, period, previous, today, onOpenProfit }: CommissionReceivedProps) {
  const { records, error, refresh } = useProfit(agencyId);
  const book = useMemo(() => (records === undefined ? null : profitBook(records, team)), [records, team]);
  const pair = useMemo(() => (book === null ? null : [period, previous].map((one) => ({ period: one, received: commissionReceived(profitReport(book, one, today)) }))), [book, period, previous, today]);
  return (
    <Card headingLevel={3} titleId="performance-commission" title="Commission received" description="On the closed deals entered under Agent profit, buyer side included." action={<TextAction className="no-print min-h-[44px]" onClick={onOpenProfit}>Open Agent profit</TextAction>}>
      {pair === null && error === undefined && <LoadingState label="Loading your deals" lines={2} />}
      {pair === null && error !== undefined && <ErrorState message="Commission received is not loaded." onRetry={() => void refresh()}>{describeSyncError(error)}</ErrorState>}
      {pair !== null && (
        <div className="flex flex-col gap-4">
          <StatGrid label="Commission received">
            {pair.map(({ period: one, received }) => <StatTile key={one.from} label={one.title} detail={[received.deals > 0 && `${received.deals} ${received.deals === 1 ? "deal" : "deals"} by closing date`, notCountedText(received.incomplete)].filter(Boolean).join(". ")}>{commissionText(received)}</StatTile>)}
          </StatGrid>
          <SourceNote>Before agent pay, fees and costs.{error !== undefined && " These figures may be out of date."} {ESTIMATE_NOTE}</SourceNote>
        </div>
      )}
    </Card>
  );
}
