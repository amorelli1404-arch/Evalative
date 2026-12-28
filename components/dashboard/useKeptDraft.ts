"use client";

/**
 * components/dashboard/useKeptDraft.ts
 *
 * What is typed into a form and not saved yet, kept while the dashboard is
 * open, so that a look at another page does not cost it. It is held in memory
 * only: a half-filled client is not a client, and nothing of an agency's is
 * written to the browser. Leaving the site with something typed asks first.
 *
 * A draft is named after the form and what it belongs to, as "client:new",
 * "listing:<id>" or "home:<client id>". A form inside another one adds a part
 * after a slash: "listing:new/property".
 */

import { createContext, useContext, useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";

export interface Held<T> {
  /** What the form opened with, for telling what was edited. */
  opened: T;
  draft: T;
}

export interface DraftShelf {
  read: <T>(key: string) => Held<T> | null;
  /** Holds what differs from what the form opened with, and lets go of what does not. */
  keep: (key: string, held: Held<unknown>) => void;
  forget: (key: string) => void;
  /** The first held draft whose name starts like this. */
  find: (start: string) => string | null;
  /** Lets go of drafts for things that no longer exist: there is no page left to finish them on. */
  keepOnly: (ownerIds: ReadonlySet<string>) => void;
}

const NEW = "new";
/** "client:<id>". The id is encoded, so whatever is in it cannot be taken for a part of the name. */
export const draftKey = (form: string, id: string): string => `${form}:${encodeURIComponent(id)}`;
const ownerOf = (key: string): string => decodeURIComponent(key.split("/")[0].split(":")[1] ?? "");
/** The outer form's name, for a draft held in a form inside it. */
export const outerDraft = (key: string): string => key.split("/")[0];

/** A form for something new that was asked for with a client or property has a draft of its own, so it never opens on another client's. */
export function newDraftKey(form: string, start: { clientId: string | null; propertyId: string | null } | null): string {
  const about = [start?.clientId, start?.propertyId].filter(Boolean).map((id) => encodeURIComponent(String(id)));
  return [form, NEW, ...about].join(":");
}

const NO_SHELF: DraftShelf = { read: () => null, keep: () => undefined, forget: () => undefined, find: () => null, keepOnly: () => undefined };
export const DraftShelfContext = createContext<DraftShelf>(NO_SHELF);
export const useDraftShelf = (): DraftShelf => useContext(DraftShelfContext);

function createShelf(drafts: Map<string, Held<unknown>>): DraftShelf {
  return {
    read: <T>(key: string) => (drafts.get(key) as Held<T> | undefined) ?? null,
    keep: (key, held) => {
      if (JSON.stringify(held.draft) === JSON.stringify(held.opened)) drafts.delete(key);
      else drafts.set(key, held);
    },
    forget: (key) => { drafts.delete(key); },
    find: (start) => Array.from(drafts.keys()).find((key) => key.startsWith(start)) ?? null,
    keepOnly: (ownerIds) => Array.from(drafts.keys()).filter((key) => ownerOf(key) !== NEW && !ownerIds.has(ownerOf(key))).forEach((key) => drafts.delete(key)),
  };
}

/** The one shelf of a dashboard, emptied when somebody else signs in. */
export function useNewDraftShelf(accountId: string | null): DraftShelf {
  const [drafts] = useState(() => new Map<string, Held<unknown>>());
  useEffect(() => () => drafts.clear(), [drafts, accountId]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (drafts.size === 0) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [drafts]);
  return useMemo(() => createShelf(drafts), [drafts]);
}

export interface KeptDraft<T> extends Held<T> {
  setDraft: Dispatch<SetStateAction<T>>;
  /** What was typed on an earlier visit is in the form again. */
  isReturned: boolean;
  /** The form opened empty, or as saved. Only then does it take the focus: one that returned opened by itself. */
  isFresh: boolean;
  /** Call when the form was saved or cancelled. */
  forget: () => void;
}

/**
 * A form's own state, held on the shelf under `key`. A null key keeps nothing, and a mounted form keeps the key it opened with.
 * A form that saves as it goes says with `isUnsaved` when it cannot, and is held only then. It writes every field, so
 * `upToDate` first takes in what a colleague saved meanwhile.
 */
export function useKeptDraft<T>(key: string | null, initial: () => T, isUnsaved: (draft: T) => boolean = () => true, upToDate: (held: Held<T>) => Held<T> = (held) => held): KeptDraft<T> {
  const shelf = useDraftShelf();
  const [name] = useState(key);
  const [held] = useState(() => {
    const found = name === null ? null : shelf.read<T>(name);
    return found && upToDate(found);
  });
  const [opened] = useState<T>(() => held?.opened ?? initial());
  const [draft, setDraft] = useState<T>(() => held?.draft ?? opened);
  const [isReturned, setIsReturned] = useState(held !== null);
  const isHeld = isUnsaved(draft);
  useEffect(() => {
    if (name === null) return;
    if (isHeld) shelf.keep(name, { opened, draft });
    else shelf.forget(name);
  }, [shelf, name, opened, draft, isHeld]);
  const forget = () => {
    if (name !== null) shelf.forget(name);
    setIsReturned(false);
  };
  return { opened, draft, setDraft, isReturned, isFresh: held === null, forget };
}
