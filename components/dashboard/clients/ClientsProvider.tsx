"use client";

/**
 * components/dashboard/clients/ClientsProvider.tsx
 *
 * The client list (lib/clients.ts) for every part of the workspace. It holds
 * other people's names and contact details, so it belongs to the account that
 * is signed in: it is read once Clerk says who that is, and nobody else on
 * the same computer is shown it.
 */

import { useUser } from "@clerk/nextjs";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { clientsKey, parseClients, type Client } from "../../../lib/clients";
import { browserStore } from "../usePersistedAssumptions";

export interface ClientsValue {
  clients: readonly Client[];
  /** False until the right account's list has been read. */
  isReady: boolean;
  /** False when the browser refused to store the last change: nothing was changed then. */
  updateClients: (change: (current: readonly Client[]) => Client[]) => boolean;
  /** The client the Clients page shows. Kept here, so coming back from a report returns to them. */
  chosenId: string | null;
  setChosenId: (id: string | null) => void;
}

const NO_CLIENTS: readonly Client[] = [];
const ClientsContext = createContext<ClientsValue | null>(null);

export function useClients(): ClientsValue {
  const value = useContext(ClientsContext);
  if (value === null) throw new Error("useClients must be used inside ClientsProvider");
  return value;
}

function readStored(accountId: string | null): Client[] {
  try {
    return parseClients(browserStore.getItem(clientsKey(accountId)));
  } catch {
    return [];
  }
}

export default function ClientsProvider({ children }: { children: ReactNode }) {
  const { isLoaded, user } = useUser();
  const accountId = user?.id ?? null;
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [stored, setStored] = useState<{ accountId: string | null; clients: Client[] } | null>(null);
  // A list belongs to the account it was read for, never to the one signed in since.
  const isReady = isLoaded && stored !== null && stored.accountId === accountId;
  const clients = isReady ? stored.clients : NO_CLIENTS;
  const latest = useRef({ clients, accountId, isReady });
  latest.current = { clients, accountId, isReady };

  useEffect(() => {
    if (!isLoaded) return undefined;
    const load = () => setStored({ accountId, clients: readStored(accountId) });
    const onStorage = (event: StorageEvent) => {
      if (event.key === clientsKey(accountId) || event.key === null) load();
    };
    load();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [isLoaded, accountId]);

  const updateClients = useCallback((change: (current: readonly Client[]) => Client[]): boolean => {
    const current = latest.current;
    if (!current.isReady) return false;
    const next = change(current.clients);
    // Written first: a client that was not kept must not look saved until the next reload.
    try {
      browserStore.setItem(clientsKey(current.accountId), JSON.stringify(next));
    } catch {
      return false;
    }
    latest.current = { ...current, clients: next };
    setStored({ accountId: current.accountId, clients: next });
    return true;
  }, []);

  const value = useMemo<ClientsValue>(() => ({ clients, isReady, updateClients, chosenId, setChosenId }), [clients, isReady, updateClients, chosenId]);
  return <ClientsContext.Provider value={value}>{children}</ClientsContext.Provider>;
}
