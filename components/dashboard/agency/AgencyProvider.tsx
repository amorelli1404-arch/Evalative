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
import { currentChoice } from "../../../lib/agency/workScope";
import { sharedRecords, workspaceStorage } from "../../../lib/agency/workspaceStorage";
import { browserAgencyRepository, type AgencyRecords, type AgencyRepository } from "../../../lib/agencyRepository";
import type { AssistantRequest } from "../../../lib/agencyAssistant/ask";
import { AccountServiceContext } from "../../../lib/api/accountService";
import { removeClient, type Client } from "../../../lib/clients";
import { localDay } from "../../../lib/followUps";
import { removeListing, type Listing, type StageFilter } from "../../../lib/listings";
import type { MarketRecord } from "../../../lib/marketRecords";
import type { MarketChoice } from "../../../lib/marketSnapshot";
import type { OpportunityDecision, WatchedArea } from "../../../lib/opportunityDecisions";
import type { OpportunitySettings } from "../../../lib/opportunitySettings";
import { keepRemoved, readRemoved, type RemovableKind, type RemovableRecord } from "../../../lib/removedRecords";
import { isSampleId, sampleAgency } from "../../../lib/sampleAgency";
import { removeValuation, type Valuation } from "../../../lib/valuations";
import { DraftShelfContext, useNewDraftShelf } from "../useKeptDraft";
import { useAgencyAccount } from "./AgencyAccountProvider";
import SampleAnswersProvider from "./SampleAnswersProvider";

type Change<T> = (current: readonly T[]) => T[];

/** What a new listing or valuation starts from. */
export interface ListingStart {
  clientId: string | null;
  propertyId: string | null;
}

/**
 * What became of a record that was to be removed: the browser refused the
 * change; it can be brought back for 30 days; it was not removed, because this
 * browser has no room for a copy ("noRoom": ask again); it is gone without a
 * copy; the agency's server had never received it; or it was a sample, which
 * nothing is kept of.
 */
export type Removal = "refused" | "recoverable" | "noRoom" | "gone" | "unsaved" | "sample";

export interface AgencyValue {
  clients: readonly Client[];
  listings: readonly Listing[];
  valuations: readonly Valuation[];
  marketRecords: readonly MarketRecord[];
  /** What was decided about the opportunities, and the areas whose market changes are watched. */
  decisions: readonly OpportunityDecision[];
  watchedAreas: readonly WatchedArea[];
  /** What the agency set about them; read it with settingsOf (lib/opportunitySettings.ts). */
  opportunitySettings: readonly OpportunitySettings[];
  /** False until the right account's records have been read. */
  isReady: boolean;
  /** The clients, listings, valuations and market records are the made-up ones of the demo. The banner above it says so (SampleNote.tsx). */
  isSample: boolean;
  /** False when the browser refused to store the change: nothing was changed then. */
  updateClients: (change: Change<Client>) => boolean;
  updateListings: (change: Change<Listing>) => boolean;
  updateValuations: (change: Change<Valuation>) => boolean;
  updateMarketRecords: (change: Change<MarketRecord>) => boolean;
  updateDecisions: (change: Change<OpportunityDecision>) => boolean;
  updateWatchedAreas: (change: Change<WatchedArea>) => boolean;
  updateOpportunitySettings: (change: Change<OpportunitySettings>) => boolean;
  /** Takes a client, listing or valuation off its list and keeps it where it can be brought back from. `isWithoutCopy`: the person agreed that it cannot be. */
  removeRecord: (kind: RemovableKind, id: string, isWithoutCopy?: boolean) => Removal;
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
  /** Whose work the lists show, "" for everyone's; read it with usePeopleChoice.ts. Held for this visit only. A new choice starts on the lists, with none of them open. */
  peopleChoice: string;
  setPeopleChoice: (choice: string) => void;
  /** The area and period of the market figures, the same on the Dashboard and under Market. Null until the agent chooses. */
  marketChoice: MarketChoice;
  setMarketChoice: (choice: MarketChoice) => void;
  /** Set once by "Add a listing" on another page; the pipeline opens the form for it and clears it. */
  listingRequest: ListingStart | null;
  requestListing: (start: ListingStart) => void;
  /** The same for a valuation: the one that is open, and what a new one was asked for with. */
  chosenValuationId: string | null;
  setChosenValuationId: (id: string | null) => void;
  valuationRequest: ListingStart | null;
  requestValuation: (start: ListingStart) => void;
  /** The lead that is open. Leads themselves are read from the service (lib/api/hooks.ts). */
  chosenLeadId: string | null;
  setChosenLeadId: (id: string | null) => void;
  /** What the Assistant shows. Kept here, so coming back from a record returns to the answer. */
  assistantRequest: AssistantRequest | null;
  askAssistant: (request: AssistantRequest | null) => void;
}

const NOTHING: AgencyRecords = { clients: [], listings: [], valuations: [], marketRecords: [], decisions: [], watchedAreas: [], opportunitySettings: [] };
/** Said about the sample itself, so they never take its place. */
const ABOUT_SAMPLE: readonly (keyof AgencyRecords)[] = ["decisions", "watchedAreas", "opportunitySettings"];
const AgencyContext = createContext<AgencyValue | null>(null);

export function useAgency(): AgencyValue {
  const value = useContext(AgencyContext);
  if (value === null) throw new Error("useAgency must be used inside AgencyProvider");
  return value;
}

function findRecord({ clients, listings, valuations }: AgencyRecords, kind: RemovableKind, id: string): RemovableRecord | null {
  const hasId = (item: { id: string }) => item.id === id;
  if (kind === "client") {
    const data = clients.find(hasId);
    return data ? { kind, data } : null;
  }
  if (kind === "listing") {
    const data = listings.find(hasId);
    return data ? { kind, data } : null;
  }
  const data = valuations.find(hasId);
  return data ? { kind, data } : null;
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
  const [askedChoice, setAskedChoice] = useState("");
  const { state: agencyState, session } = useAgencyAccount();
  // Checked against the team as it is now: a person or team can be gone since.
  const peopleChoice = currentChoice(session === null ? null : agencyState, askedChoice);
  const [marketChoice, setMarketChoice] = useState<MarketChoice>({ area: null, months: null });
  const [listingRequest, setListingRequest] = useState<ListingStart | null>(null);
  const [chosenValuationId, setChosenValuation] = useState<string | null>(null);
  const [valuationRequest, setValuationRequest] = useState<ListingStart | null>(null);
  const [chosenLeadId, setChosenLeadId] = useState<string | null>(null);
  const [assistantRequest, askAssistant] = useState<AssistantRequest | null>(null);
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

  const setPeopleChoice = useCallback((choice: string) => {
    setAskedChoice(choice);
    setChosenId(null);
    setChosenListing(null);
    setChosenValuation(null);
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
    // Deletes what is past its 30 days, also for somebody who has joined an agency since.
    readRemoved(workspaceStorage, accountId, new Date());
    return repository.subscribe(accountId, load);
  }, [isLoaded, accountId, repository]);

  const update = useCallback(<K extends keyof AgencyRecords>(kind: K, change: Change<AgencyRecords[K][number]>, write: (accountId: string | null, list: AgencyRecords[K]) => boolean): boolean => {
    const current = latest.current;
    if (!current.isReady) return false;
    const next = change(current.shown[kind]) as AgencyRecords[K];
    if (current.isSample) {
      const added = ABOUT_SAMPLE.includes(kind) ? [] : (next as readonly { id: string }[]).filter((item) => !isSampleId(item.id));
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
  const updateDecisions = useCallback((change: Change<OpportunityDecision>) => update("decisions", change, repository.writeDecisions), [update, repository]);
  const updateWatchedAreas = useCallback((change: Change<WatchedArea>) => update("watchedAreas", change, repository.writeWatchedAreas), [update, repository]);
  const updateOpportunitySettings = useCallback((change: Change<OpportunitySettings>) => update("opportunitySettings", change, repository.writeOpportunitySettings), [update, repository]);

  const removeRecord = useCallback((kind: RemovableKind, id: string, isWithoutCopy = false): Removal => {
    const { shown: before, accountId: owner, isSample: wasSample } = latest.current;
    const record = findRecord(before, kind, id);
    // Off the list first, so that deleting works in a browser that is full.
    const isRemoved = kind === "client" ? updateClients((list) => removeClient(list, id)) : kind === "listing" ? updateListings((list) => removeListing(list, id)) : updateValuations((list) => removeValuation(list, id));
    if (!isRemoved) return "refused";
    if (wasSample) return "sample";
    // Another tab, or a colleague, removed it already, and it was kept then.
    if (record === null) return "recoverable";
    // The agency's server keeps what it has received; nothing of the agency's is written to this browser.
    const session = sharedRecords();
    if (session !== null) return session.dataOf({ kind, key: encodeURIComponent(id) }) === undefined ? "unsaved" : "recoverable";
    if (isWithoutCopy) return "gone";
    if (keepRemoved(workspaceStorage, owner, record, new Date())) return "recoverable";
    // Back on its list, where it fitted a moment ago, until the person agrees to lose it.
    const isBack = kind === "client" ? updateClients(() => [...before.clients]) : kind === "listing" ? updateListings(() => [...before.listings]) : updateValuations(() => [...before.valuations]);
    return isBack ? "noRoom" : "gone";
  }, [updateClients, updateListings, updateValuations]);

  const drafts = useNewDraftShelf(accountId);
  // Something a colleague or another tab removed has no page left to finish a draft on.
  useEffect(() => {
    if (isReady) drafts.keepOnly(new Set([...shown.clients, ...shown.listings, ...shown.valuations].map(({ id }) => id)));
  }, [drafts, isReady, shown]);

  const value = useMemo<AgencyValue>(
    () => ({
      ...shown, isReady, isSample, updateClients, updateListings, updateValuations, updateMarketRecords, updateDecisions, updateWatchedAreas, updateOpportunitySettings, removeRecord, repository, chosenId, setChosenId, chosenListingId, setChosenListingId, stageFilter, setStageFilter, peopleChoice, setPeopleChoice, marketChoice, setMarketChoice, listingRequest, requestListing,
      chosenValuationId, setChosenValuationId, valuationRequest, requestValuation, chosenLeadId, setChosenLeadId, assistantRequest, askAssistant,
    }),
    [shown, isReady, isSample, repository, updateClients, updateListings, updateValuations, updateMarketRecords, updateDecisions, updateWatchedAreas, updateOpportunitySettings, removeRecord, chosenId, chosenListingId, setChosenListingId, stageFilter, peopleChoice, setPeopleChoice, marketChoice, listingRequest, requestListing, chosenValuationId, setChosenValuationId, valuationRequest, requestValuation, chosenLeadId, assistantRequest],
  );
  return <AgencyContext.Provider value={value}><DraftShelfContext.Provider value={drafts}><SampleAnswersProvider isSample={isSample}>{children}</SampleAnswersProvider></DraftShelfContext.Provider></AgencyContext.Provider>;
}
