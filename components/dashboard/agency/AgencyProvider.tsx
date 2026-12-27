"use client";

/**
 * components/dashboard/agency/AgencyProvider.tsx
 *
 * The agency's clients, listings, valuations and market records for every part of
 * the workspace, read and written through one data layer (lib/agencyRepository.ts). They hold
 * other people's names and contact details, so they belong to the account
 * that is signed in: they are read once Clerk says who that is, and nobody
 * else on the same computer is shown them.
 *
 * The public demo opens on a sample agency (lib/sampleAgency.ts) until the
 * visitor adds a client, a listing or a valuation. Changes to the sample last for the visit
 * and are never stored.
 */

import { useUser } from "@clerk/nextjs";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { browserAgencyRepository, type AgencyRecords, type AgencyRepository } from "../../../lib/agencyRepository";
import { AccountServiceContext } from "../../../lib/api/accountService";
import type { Client } from "../../../lib/clients";
import { localDay } from "../../../lib/followUps";
import type { Listing, StageFilter } from "../../../lib/listings";
import type { MarketRecord } from "../../../lib/marketRecords";
import { isSampleId, sampleAgency } from "../../../lib/sampleAgency";
import type { Valuation } from "../../../lib/valuations";

type Change<T> = (current: readonly T[]) => T[];

/** What a new listing or valuation starts from. */
export interface ListingStart {
  clientId: string | null;
  propertyId: string | null;
}

export interface AgencyValue {
  clients: readonly Client[];
  listings: readonly Listing[];
  valuations: readonly Valuation[];
  marketRecords: readonly MarketRecord[];
  /** False until the right account's records have been read. */
  isReady: boolean;
  /** The clients, listings, valuations and market records are the made-up ones of the demo: mark them "Sample data". */
  isSample: boolean;
  /** False when the browser refused to store the change: nothing was changed then. */
  updateClients: (change: Change<Client>) => boolean;
  updateListings: (change: Change<Listing>) => boolean;
  updateValuations: (change: Change<Valuation>) => boolean;
  updateMarketRecords: (change: Change<MarketRecord>) => boolean;
  /** Where other records of a client are read and written (lib/agencyRepository.ts). */
  repository: AgencyRepository;
  /** The client and the listing their pages show. Kept here, so coming back from a report returns to them. */
  chosenId: string | null;
  setChosenId: (id: string | null) => void;
  chosenListingId: string | null;
  /** Also takes back a request for a new listing that was not opened. */
  setChosenListingId: (id: string | null) => void;
  /** The stage the pipeline shows. */
  stageFilter: StageFilter;
  setStageFilter: (stage: StageFilter) => void;
  /** Set once by "Add a listing" on another page; the pipeline opens the form for it and clears it. */
  listingRequest: ListingStart | null;
  requestListing: (start: ListingStart) => void;
  /** The same for a valuation: the one that is open, and what a new one was asked for with. */
  chosenValuationId: string | null;
  setChosenValuationId: (id: string | null) => void;
  valuationRequest: ListingStart | null;
  requestValuation: (start: ListingStart) => void;
}

const NOTHING: AgencyRecords = { clients: [], listings: [], valuations: [], marketRecords: [] };
const AgencyContext = createContext<AgencyValue | null>(null);

export function useAgency(): AgencyValue {
  const value = useContext(AgencyContext);
  if (value === null) throw new Error("useAgency must be used inside AgencyProvider");
  return value;
}

interface Latest {
  own: AgencyRecords;
  shown: AgencyRecords;
  accountId: string | null;
  isReady: boolean;
  isSample: boolean;
}

export default function AgencyProvider({ children, repository = browserAgencyRepository }: { children: ReactNode; repository?: AgencyRepository }) {
  const { isLoaded, user } = useUser();
  const accountId = user?.id ?? null;
  const isDemo = !useContext(AccountServiceContext);
  const [stored, setStored] = useState<{ accountId: string | null; records: AgencyRecords } | null>(null);
  const [sample, setSample] = useState<AgencyRecords>(NOTHING);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [chosenListingId, setChosenListing] = useState<string | null>(null);
  const [stageFilter, setStageFilter] = useState<StageFilter>("all");
  const [listingRequest, setListingRequest] = useState<ListingStart | null>(null);
  const [chosenValuationId, setChosenValuation] = useState<string | null>(null);
  const [valuationRequest, setValuationRequest] = useState<ListingStart | null>(null);
  const setChosenListingId = useCallback((id: string | null) => {
    setChosenListing(id);
    setListingRequest(null);
  }, []);
  const requestListing = useCallback((start: ListingStart) => {
    setChosenListing(null);
    setListingRequest(start);
  }, []);
  const setChosenValuationId = useCallback((id: string | null) => {
    setChosenValuation(id);
    setValuationRequest(null);
  }, []);
  const requestValuation = useCallback((start: ListingStart) => {
    setChosenValuation(null);
    setValuationRequest(start);
  }, []);

  // Records belong to the account they were read for, never to the one signed in since.
  const isReady = isLoaded && stored !== null && stored.accountId === accountId;
  const own = isReady ? stored.records : NOTHING;
  const isSample = isDemo && isReady && own.clients.length === 0 && own.listings.length === 0 && own.valuations.length === 0 && own.marketRecords.length === 0;
  const shown = isSample ? sample : own;
  const latest = useRef<Latest>({ own, shown, accountId, isReady, isSample });
  latest.current = { own, shown, accountId, isReady, isSample };

  useEffect(() => {
    if (!isLoaded) return undefined;
    const load = () => {
      const records = repository.read(accountId);
      // At once, so a change made before the next render starts from what a colleague just added.
      if (!latest.current.isSample) latest.current = { ...latest.current, own: records, shown: records };
      setStored({ accountId, records });
    };
    setSample(sampleAgency(localDay(new Date())));
    load();
    return repository.subscribe(accountId, load);
  }, [isLoaded, accountId, repository]);

  const update = useCallback(<K extends keyof AgencyRecords>(kind: K, change: Change<AgencyRecords[K][number]>, write: (accountId: string | null, list: AgencyRecords[K]) => boolean): boolean => {
    const current = latest.current;
    if (!current.isReady) return false;
    const next = change(current.shown[kind]) as AgencyRecords[K];
    if (current.isSample) {
      const added = (next as readonly { id: string }[]).filter((item) => !isSampleId(item.id));
      if (added.length === 0) {
        latest.current = { ...current, shown: { ...current.shown, [kind]: next } };
        setSample((records) => ({ ...records, [kind]: next }));
        return true;
      }
      // The visitor's own first record: it is kept, and the sample is put away.
      return keep(current, kind, added as unknown as AgencyRecords[K], write);
    }
    return keep(current, kind, next, write);

    function keep(from: Latest, key: K, list: AgencyRecords[K], store: typeof write): boolean {
      // Written first: a record that was not kept must not look saved until the next reload.
      if (!store(from.accountId, list)) return false;
      const records = { ...from.own, [key]: list };
      latest.current = { ...from, own: records, shown: records, isSample: false };
      setStored({ accountId: from.accountId, records });
      return true;
    }
  }, []);

  const updateClients = useCallback((change: Change<Client>) => update("clients", change, repository.writeClients), [update, repository]);
  const updateListings = useCallback((change: Change<Listing>) => update("listings", change, repository.writeListings), [update, repository]);
  const updateValuations = useCallback((change: Change<Valuation>) => update("valuations", change, repository.writeValuations), [update, repository]);
  const updateMarketRecords = useCallback((change: Change<MarketRecord>) => update("marketRecords", change, repository.writeMarketRecords), [update, repository]);

  const value = useMemo<AgencyValue>(
    () => ({
      ...shown, isReady, isSample, updateClients, updateListings, updateValuations, updateMarketRecords, repository, chosenId, setChosenId, chosenListingId, setChosenListingId, stageFilter, setStageFilter, listingRequest, requestListing,
      chosenValuationId, setChosenValuationId, valuationRequest, requestValuation,
    }),
    [shown, isReady, isSample, repository, updateClients, updateListings, updateValuations, updateMarketRecords, chosenId, chosenListingId, setChosenListingId, stageFilter, listingRequest, requestListing, chosenValuationId, setChosenValuationId, valuationRequest, requestValuation],
  );
  return <AgencyContext.Provider value={value}>{children}</AgencyContext.Provider>;
}
