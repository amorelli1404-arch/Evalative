"use client";

/**
 * components/dashboard/workspace/useOpenProperty.ts
 *
 * Which home the workspace has open, whether it is synced or kept in this
 * browser. Everything stored per property is keyed on this id.
 *
 * - `id` is null for the sample property. It is also null for a moment after
 *   the page loads and while another home is being opened, so read when it
 *   changes and write only when the user does something.
 * - The id of a browser-kept home means nothing to the backend. Never pass
 *   it to an API hook; use connectedProperty.propertyId there.
 */

import { useMemo } from "react";
import type { PropertyRecord } from "../../../lib/propertyRecords";
import { useConnectedProperty } from "../AssumptionsContext";
import { useWorkspace } from "./WorkspaceProvider";

export interface OpenProperty {
  id: string | null;
  /** The record of a home kept in this browser; null for a synced home and the sample. */
  ownRecord: PropertyRecord | null;
  /** Null for the sample, and until a synced home has loaded. */
  title: string | null;
  locality: string | null;
}

export function useOpenProperty(): OpenProperty {
  const { propertyId, property } = useConnectedProperty();
  const { records } = useWorkspace();
  return useMemo(() => {
    if (propertyId === null) {
      const ownRecord = records.find((record) => record.isActive && record.status === "own") ?? null;
      return { id: ownRecord?.id ?? null, ownRecord, title: ownRecord?.title ?? null, locality: ownRecord?.locality || null };
    }
    const record = records.find((entry) => entry.id === propertyId);
    // The property itself can load before the list does.
    const title = record?.title ?? property?.address_line1 ?? null;
    const locality = record?.locality ?? (property ? `${property.city}, ${property.state} ${property.zip_code}`.trim() : null);
    return { id: propertyId, ownRecord: null, title, locality: locality || null };
  }, [propertyId, property, records]);
}

/** Whether the figures are the sample property's: neither a synced home nor one the reader saved. */
export function useIsSampleHome(): boolean {
  const { propertyId } = useConnectedProperty();
  const { ownRecord } = useOpenProperty();
  return propertyId === null && ownRecord === null;
}
