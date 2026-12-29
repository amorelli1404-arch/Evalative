"use client";

/** components/dashboard/today/NobodysWork.tsx: for an owner, one line on what nobody looks after, and the way to it. Not there when there is nothing. */

import { NOBODY, nobodyText } from "../../../lib/agency/workScope";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useAgency } from "../agency/AgencyProvider";
import { usePeopleChoice } from "../agency/usePeopleChoice";
import { useFollowUps } from "../home/useFollowUps";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import type { TodayActions } from "./useTodayActions";

export default function NobodysWork({ actions }: { actions: TodayActions }) {
  const { state } = useAgencyAccount();
  const { clients, listings, valuations } = useAgency();
  const { items } = useFollowUps();
  const { options, choose, isNobodys } = usePeopleChoice();
  if (state?.role !== "owner" || options.length === 0) return null;
  const kinds = [
    { one: "client", many: "clients", count: clients.filter(({ id }) => isNobodys("client", id)).length, open: actions.openClients },
    { one: "listing", many: "listings", count: listings.filter(({ id }) => isNobodys("listing", id)).length, open: () => actions.openListings() },
    { one: "valuation", many: "valuations", count: valuations.filter(({ id }) => isNobodys("valuation", id)).length, open: () => actions.openValuation(null) },
    { one: "task", many: "tasks", count: items.filter(({ id, isDone }) => !isDone && isNobodys("task", id)).length, open: actions.openTasks },
  ];
  const text = nobodyText(kinds);
  if (text === null) return null;
  const show = () => {
    choose(NOBODY);
    kinds.find(({ count }) => count > 0)?.open();
  };
  return (
    <p className="flex min-h-[44px] flex-wrap items-center gap-x-4" style={{ ...TYPE.body, color: COLORS.ink }}>
      {text}.
      <TextAction className="no-print min-h-[44px] text-[16px]" onClick={show}>Show them</TextAction>
    </p>
  );
}
