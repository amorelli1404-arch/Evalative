"use client";

/**
 * components/dashboard/monthly/useUpdateClient.ts
 *
 * Which client the update is for. A client's update holds that client's
 * properties only, so nothing about another client can go out with it. The
 * stored months are not changed.
 */

import { useMemo, useState } from "react";
import { clientOfProperty, type Client } from "../../../lib/clients";
import { reportForProperties, type MonthlyReport } from "../../../lib/monthlyReport";
import { useAgency } from "../agency/AgencyProvider";
import { useOpenProperty } from "../workspace/useOpenProperty";

export interface UpdateClientChoice {
  /** Clients with at least one property on record. */
  clients: Client[];
  /** Null: every property, for the agent's own use. */
  client: Client | null;
  setClientId: (id: string | null) => void;
  /** The months in which the chosen client's properties appear, newest first. Never empty when `all` is not. */
  reports: MonthlyReport[];
}

const isOnRecord = (client: Client, all: readonly MonthlyReport[]): boolean =>
  all.some((report) => report.homes.some((home) => client.propertyIds.includes(home.id)));

/** Starts with the client chosen under Clients, then the open property's one, then the first. */
export function useUpdateClient(all: MonthlyReport[]): UpdateClientChoice {
  const { clients: everyone, chosenId } = useAgency();
  const { id: openPropertyId } = useOpenProperty();
  // Undefined until the agent picks: null is a choice of its own.
  const [pickedId, setPickedId] = useState<string | null | undefined>(undefined);
  const clients = useMemo(() => everyone.filter((client) => isOnRecord(client, all)), [everyone, all]);

  const byId = (id: string | null | undefined) => clients.find((client) => client.id === id);
  const suggested = byId(chosenId) ?? byId(clientOfProperty(clients, openPropertyId)?.id) ?? clients[0] ?? null;
  const client = pickedId === null ? null : byId(pickedId) ?? suggested;
  const reports = useMemo(
    () => (client === null ? all : all.map((report) => reportForProperties(report, client.propertyIds)).filter((report) => report.homes.length > 0)),
    [all, client],
  );
  return { clients, client, setClientId: setPickedId, reports };
}
