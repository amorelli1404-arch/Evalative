"use client";

/**
 * components/dashboard/agencyAssistant/useAssistant.ts
 *
 * The records the Assistant answers from: those of the dashboard, already
 * limited to what this person may see, and what its buttons open and do.
 */

import { useUser } from "@clerk/nextjs";
import { useEffect, useMemo, useState } from "react";
import type { AskedAbout } from "../../../lib/agencyAssistant/ask";
import type { AssistantRecords } from "../../../lib/agencyAssistant/context";
import { parseSchedule, scheduleKey, type RoutineChoice } from "../../../lib/agencyAssistant/schedule";
import type { AnswerTarget, MessageAbout, ReminderStart, TopicKey } from "../../../lib/agencyAssistant/types";
import { useLeads } from "../../../lib/api/hooks";
import type { Lead } from "../../../lib/api/leads";
import { addFollowUp } from "../../../lib/followUps";
import { settingsOf } from "../../../lib/opportunitySettings";
import { useAgency } from "../agency/AgencyProvider";
import { useAgencyProperties } from "../agency/useAgencyProperties";
import { useTypicalDays } from "../agency/useListingMarket";
import { useCanBeElsewhere } from "../agency/useWorkScope";
import { useFollowUps } from "../home/useFollowUps";
import { useLeadAccount } from "../leads/useLeadDesk";
import { useOpenOpportunity, useOpportunities } from "../opportunities/useOpportunities";
import type { PanelProps } from "../PremiumDashboard";
import { browserStore } from "../usePersistedAssumptions";
import { useWorkspace } from "../workspace/WorkspaceProvider";

/** Every lead once: the open ones, however old, and the newest of the others. */
const joined = (lists: readonly (readonly Lead[])[]): Lead[] => Array.from(new Map(lists.flat().map((lead) => [lead.id, lead])).values());

export function useAssistantRecords(today: string): { records: AssistantRecords; isLoading: boolean } {
  const { clients, listings, valuations, marketRecords, watchedAreas, opportunitySettings, repository, isSample } = useAgency();
  const { records: properties } = useAgencyProperties();
  const { typicalOf, isLoading: isTypicalLoading } = useTypicalDays(listings, properties);
  const { items: opportunities } = useOpportunities(today);
  const { isLoading: arePropertiesLoading } = useWorkspace();
  const { agencyId } = useLeadAccount();
  const open = useLeads(agencyId, "open");
  const others = useLeads(agencyId, "all", false);
  const isPartial = useCanBeElsewhere();
  const isUnread = agencyId !== null && (open.list === undefined || others.list === undefined);
  const leads = agencyId === null ? [] : isUnread ? null : joined([open.list?.leads ?? [], others.list?.leads ?? []]);
  return {
    records: {
      today, clients, listings, valuations, marketRecords, properties, opportunities, typicalOf, leads, isPartial, staleAfterDays: settingsOf(opportunitySettings).staleAfterDays,
      affordabilityOf: repository.readAffordability, areas: watchedAreas.length === 0 ? null : watchedAreas.map(({ area }) => area),
    },
    isLoading: isTypicalLoading || (!isSample && arePropertiesLoading) || (isUnread && open.error === undefined && others.error === undefined),
  };
}

/** Opens the record a line comes from. */
export function useOpenTarget(onNavigate: PanelProps["onNavigate"]): (target: AnswerTarget) => void {
  const { setChosenLeadId } = useAgency();
  const open = useOpenOpportunity(onNavigate);
  return (target) => {
    if (target.kind === "view") return onNavigate(target.view);
    if (target.kind !== "lead") return open(target);
    setChosenLeadId(target.id);
    return onNavigate("leads");
  };
}

/** Opens the Assistant from another page, about what is on the screen there. */
export function useAssistantShortcuts(onNavigate: PanelProps["onNavigate"]): { answer: (topic: TopicKey, about: AskedAbout) => void; write: (about: MessageAbout) => void } {
  const { askAssistant } = useAgency();
  return {
    answer: (topic, about) => { askAssistant({ kind: "answer", topic, about }); onNavigate("assistant"); },
    write: (about) => { askAssistant({ kind: "message", about }); onNavigate("assistant"); },
  };
}

export interface Reminders {
  /** The day an open task with these words is due, or undefined when there is none. */
  dueOf: (start: ReminderStart) => string | null | undefined;
  add: (start: ReminderStart) => void;
  isKept: boolean;
}

/** Reminders are tasks: listed under Tasks at once and on the Dashboard on their day, for whoever sees the property. */
export function useReminders(): Reminders {
  const { items, update, isKept } = useFollowUps();
  return {
    isKept,
    dueOf: ({ text, propertyId }) => items.find((item) => !item.isDone && item.text === text && item.propertyId === propertyId)?.dueOn,
    add: (start) => update((list) => addFollowUp(list, start, crypto.randomUUID())),
  };
}

export interface Schedule {
  choices: readonly RoutineChoice[];
  update: (change: (choices: readonly RoutineChoice[]) => RoutineChoice[]) => void;
  isKept: boolean;
}

/** Each person's own, kept in this browser. */
export function useSchedule(): Schedule {
  const { isLoaded, user } = useUser();
  const key = scheduleKey(user?.id ?? null);
  const [choices, setChoices] = useState<RoutineChoice[]>([]);
  const [isKept, setIsKept] = useState(true);
  useEffect(() => {
    if (!isLoaded) return;
    try {
      setChoices(parseSchedule(browserStore.getItem(key)));
    } catch {
      setIsKept(false);
    }
  }, [isLoaded, key]);
  return useMemo(() => ({
    choices, isKept,
    update: (change) => {
      const next = change(choices);
      setChoices(next);
      try {
        browserStore.setItem(key, JSON.stringify(next));
        setIsKept(true);
      } catch {
        setIsKept(false);
      }
    },
  }), [choices, isKept, key]);
}
