"use client";

/**
 * components/dashboard/workspace/useMissingHomes.ts
 *
 * Where an agency keeps work apart, a client or listing that a colleague
 * hands over arrives on its own, and its home is not on the list yet. The
 * homes are then read again: once for each home, so one that was removed is
 * not asked for over and over. A home that is handed over without a client
 * is named by nothing, so the list is also read again every few minutes.
 */

import { useEffect, useRef } from "react";
import { homesNotListed } from "../../../lib/agency/workScope";
import { useAgency } from "../agency/AgencyProvider";
import { useWorkScope } from "../agency/useWorkScope";

const REREAD_MS = 5 * 60_000;

/** `listed`: the looked-up homes on the list; undefined while it is not here. */
export function useMissingHomes(listed: readonly { id: string }[] | undefined, refresh: () => Promise<void>): void {
  const { isSample, clients, listings, valuations } = useAgency();
  const scope = useWorkScope();
  const isApart = scope !== null;
  // An owner has every home on the list already.
  const canGain = !isSample && (scope === "own" || scope === "team");
  const asked = useRef<ReadonlySet<string>>(new Set());
  useEffect(() => {
    if (!isApart || isSample || listed === undefined) return;
    const named = [...clients.flatMap(({ propertyIds }) => propertyIds), ...[...listings, ...valuations].map(({ propertyId }) => propertyId)];
    const missing = homesNotListed(named, listed.map(({ id }) => id)).filter((id) => !asked.current.has(id));
    if (missing.length === 0) return;
    asked.current = new Set([...Array.from(asked.current), ...missing]);
    void refresh();
  }, [isApart, isSample, clients, listings, valuations, listed, refresh]);
  useEffect(() => {
    if (!canGain) return undefined;
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, REREAD_MS);
    return () => window.clearInterval(timer);
  }, [canGain, refresh]);
}
