"use client";

/**
 * components/dashboard/today/useMonthProfit.ts
 *
 * What the agency made this month and the one before, for the Dashboard. The
 * records are those of the Agent profit page and the figures come from its
 * own calculation (lib/agencyMonth.ts), so the two can never differ. The
 * service sends them to owners only, and for anybody else nothing is asked.
 */

import { useMemo } from "react";
import { agencyMonthProfit, type AgencyMonthProfit } from "../../../lib/agencyMonth";
import { ApiError } from "../../../lib/api/client";
import { useProfit } from "../../../lib/api/hooks";
import { useLeadAccount } from "../leads/useLeadDesk";

/** No such page at this service, or not for this person: then there is nothing to say about it. */
const NOT_OFFERED: readonly number[] = [403, 404];

export type MonthProfitState =
  | { status: "hidden" }
  | { status: "loading" }
  | { status: "failed"; retry: () => void }
  | { status: "ready"; profit: AgencyMonthProfit; /** Another try to read it failed since. */ isOld: boolean };

export function useMonthProfit(today: string): MonthProfitState {
  const { agencyId, isOwner, team } = useLeadAccount();
  const { records, error, refresh } = useProfit(isOwner ? agencyId : null);
  const teamKey = team.map(({ id, name }) => `${id} ${name}`).join("\n");
  // The team is made anew on every render, so what it says is compared.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const profit = useMemo(() => (records === undefined ? null : agencyMonthProfit(records, team, today)), [records, teamKey, today]);
  if (!isOwner || (error instanceof ApiError && NOT_OFFERED.includes(error.status))) return { status: "hidden" };
  if (profit !== null) return { status: "ready", profit, isOld: error !== undefined };
  return error === undefined ? { status: "loading" } : { status: "failed", retry: () => void refresh() };
}
