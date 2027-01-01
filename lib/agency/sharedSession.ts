/**
 * lib/agency/sharedSession.ts
 *
 * The agency's records while the dashboard is open. The screens read and
 * write them at once, in memory, under the same names they use for the
 * browser's own storage; this file sends what changed a moment later and
 * fetches what colleagues changed. Nothing of the agency's is written to the
 * browser, so somebody who loses access keeps nothing.
 *
 * One request at a time: first what changed elsewhere, then what changed
 * here. Reading and saving have a limit each, so changes are also sent when
 * too much was read. A change that could not be sent stays, is sent again, and is counted
 * in the status until it is saved.
 *
 * When the person can see something else than before, because they became an
 * owner or their work went to a colleague, the server says to start again.
 * This session then only waits: whoever opened it opens a new one, which
 * takes over what was not sent yet.
 */

import { ApiError, TIMEOUT_ERROR_NAME } from "../api/client";
import type { AgencyApi, NewRecord, RecordChange, RecordState } from "../api/agency";
import { canonical, mergeRecords, type MergeRule, type Merged, type RecordData } from "./merge";
import { changesTo, reportsFrom } from "../monthlyReport/homeRecords";
import { MONTHLY_REPORTS_KEY } from "../personalSlots";
import { settleValuation } from "./settleValuation";
import {
  asRead, isKeptByItself, isMonthlyHome, isRecordOf, mapRecordKey, monthlyHomeRecord, partOfMapKey, sharedValueOf, slotRecord, storageKeyOf,
  type ListValue, type MapValue, type RecordKind, type RecordName,
} from "./sharedKeys";

const SAVE_DELAY_MS = 800;
const POLL_MS = 45_000;
const RETRY_MS = [3_000, 10_000, 30_000, 60_000] as const;
const MAX_BATCH = 200;
/** The host refuses a request of more than 4.5 MB. */
const MAX_BATCH_CHARS = 2_000_000;
const STATUS_UNAUTHORISED = 401;
const STATUS_FORBIDDEN = 403;
const STATUS_TOO_MUCH = 429;
const REFUSED_FOR_NOW: readonly number[] = [409, STATUS_TOO_MUCH];
const SERVER_ERROR_MIN = 500;
/** What the person can see may change once more while it is read. Not this often. */
const MAX_READS = 3;
const WITH_A_COLLEAGUE = "Something you changed is with a colleague now, so your last change to it was not saved.";
/** One short drop is nothing to tell; this many failures in a row is. */
const FAILURES_UNTIL_BEHIND = 3;

/** The service is there and says why it will not do it now. Its sentence is for the person, and nothing that was asked for is lost or gone. */
export const isRefusalForNow = (err: unknown): boolean => err instanceof ApiError && REFUSED_FOR_NOW.includes(err.status);

/** Why the agency's workspace did not answer, in words for the person. It names the workspace, and leaves what happens next to whoever shows it. */
export function describeSyncError(err: unknown): string {
  if (err instanceof ApiError && err.status === STATUS_UNAUTHORISED) return "Your session has ended. Sign in again.";
  if (err instanceof ApiError && err.status < SERVER_ERROR_MIN) return err.message;
  const isUnanswered = err instanceof TypeError || (err instanceof Error && err.name === TIMEOUT_ERROR_NAME);
  return isUnanswered ? "Your agency's workspace could not be reached. Check your connection." : "The agency's workspace had a problem.";
}

/** The kinds a person edits knowingly. Elsewhere the newer figures simply replace the older. */
const SPOKEN_KIND: Partial<Record<RecordKind, string>> = { client: "client", listing: "listing", valuation: "valuation", task: "task", property: "property" };

interface Spoken {
  noun: string | null;
  rule: MergeRule;
  /** Said when both people changed the same part. */
  clash: string;
}

/** What to call a record, and how two versions of it go together. */
function spokenOf({ kind, key }: RecordName): Spoken {
  if (key.startsWith("evalative.report.notes.v1:")) {
    return { noun: "property's notes", rule: "prose", clash: "You and a colleague changed a property's notes at the same time. Both texts were kept. Check that they read well together." };
  }
  if (key.startsWith("evalative.propertyReport.v1:")) {
    return { noun: "property's saved reports", rule: "versions", clash: "You and a colleague saved a report of the same property at the same time. Both were kept, and yours has the next number." };
  }
  const noun = SPOKEN_KIND[kind] ?? null;
  return { noun, rule: "fields", clash: `You and a colleague changed the same detail of a ${noun} at the same time. Yours was kept. Check that it is right.` };
}

/** How a listing ended. These say one thing together, so they are never put together from two people's answers. */
const OUTCOME_FIELDS: readonly string[] = ["closesOn", "contractOn", "soldPrice", "endedAs", "endedOn"];

/** One closed a listing as sold while the other ended it without a sale: the outcome entered here stands as a whole, and the person is told. */
function settleListing(merged: Merged, base: RecordData, mine: RecordData, theirs: RecordData): Merged {
  const isClosedByBoth = base.stage !== "closed" && mine.stage === "closed" && theirs.stage === "closed";
  if (!isClosedByBoth || (mine.endedAs === undefined) === (theirs.endedAs === undefined)) return merged;
  const [others, outcome] = [Object.entries(merged.data).filter(([key]) => !OUTCOME_FIELDS.includes(key)), Object.entries(mine).filter(([key]) => OUTCOME_FIELDS.includes(key))];
  return { data: Object.fromEntries([...others, ...outcome]), isClash: true };
}

interface Entry extends RecordName {
  /** As shown here; null when it is removed. */
  data: RecordData | null;
  /** As the server last had it. */
  saved: RecordData | null;
  version: number | null;
  /** The member who looks after it, null for nobody. Undefined until the server has said. */
  person: string | null | undefined;
  /** What the server would not take, so it is not sent again until it changes. */
  refused: string | null;
}

export interface SyncStatus {
  /** Changes not saved yet. */
  unsaved: number;
  /** Why the last try did not work; null while all is well. */
  problem: string | null;
  /** Changes the server will not take as they are. */
  refused: string | null;
  /** What became of a change a colleague made at the same time. */
  clash: string | null;
  /** The person no longer works at the agency: everything here is gone. */
  isEnded: boolean;
  /** Fetching was refused, or has failed several times in a row, so what colleagues changed is not coming in. */
  isBehind?: boolean;
  /** What the person can see has changed: these records are not to be shown any more, and a new session takes over. */
  isOutdated?: boolean;
}

const ALL_SAVED: SyncStatus = { unsaved: 0, problem: null, refused: null, clash: null, isEnded: false, isBehind: false, isOutdated: false };

export interface SharedSessionOptions {
  accountId: string;
  /** Said with every request, so a page left open after the person moved to another agency is refused. */
  agencyId: string;
  api: Pick<AgencyApi, "listRecords" | "saveRecords">;
  /** The browser's own storage, for the parts of a map that are the person's. */
  browser: Pick<Storage, "getItem" | "setItem">;
  /** Called with the names of the stored values a colleague changed. */
  onRemoteChange: (storageKeys: readonly string[]) => void;
  /** True while nobody can see the page. Nothing is fetched on a timer then; whoever opens the session calls sync() when the person is back. */
  isHidden?: () => boolean;
}

const emptyEntry = ({ kind, key }: RecordName): Entry => ({ kind, key, data: null, saved: null, version: null, person: undefined, refused: null });
const entryId = ({ kind, key }: RecordName): string => `${kind}/${key}`;
/** What came from the server unchanged is the same object, so thousands of records are not compared again at every look. */
const isDirty = (entry: Entry): boolean => entry.data !== entry.saved && canonical(entry.data) !== canonical(entry.saved);
const readMap = (text: string | null): RecordData => {
  try {
    const parsed: unknown = JSON.parse(text ?? "null");
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? (parsed as RecordData) : {};
  } catch {
    return {};
  }
};

/** The screens read fewer things from a list than it holds, because it is over its limit. */
const isCut = (data: RecordData, read: RecordData): boolean =>
  Object.entries(data).some(([key, value]) => { const shown = read[key]; return Array.isArray(value) && Array.isArray(shown) && shown.length < value.length; });

export class SharedSession {
  private readonly options: SharedSessionOptions;
  private readonly entries = new Map<string, Entry>();
  /** Which of them are not saved as they are, in the order they were changed: asked for at every look, among tens of thousands. */
  private readonly unsaved = new Set<string>();
  private readonly texts = new Map<string, string | null>();
  private readonly fixed = new Map<string, string>();
  private readonly listeners = new Set<() => void>();
  private status: SyncStatus = ALL_SAVED;
  private after = 0;
  private view = "";
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running: Promise<void> | null = null;
  private isClosed = false;
  private failures = 0;
  private peopleVersion = 0;

  constructor(options: SharedSessionOptions) {
    this.options = options;
  }

  // ------------------------------------------------------------ for the screens
  getItem(storageKey: string): string | null {
    const fixed = this.fixed.get(storageKey);
    if (fixed !== undefined) return fixed;
    const known = this.texts.get(storageKey);
    if (known !== undefined) return known;
    const text = this.buildText(storageKey);
    this.texts.set(storageKey, text);
    return text;
  }

  setItem(storageKey: string, text: string): void {
    // Said by the settings, which save these another way.
    if (this.fixed.has(storageKey)) throw new Error("These details are changed in the agency's settings.");
    const value = sharedValueOf(storageKey);
    if (value === null || this.isClosed) return;
    if (storageKey === MONTHLY_REPORTS_KEY) this.putMonthly(text);
    else if (value.shape === "slot") this.put(slotRecord(value, storageKey), { text });
    else if (value.shape === "list") this.putList(value, storageKey, text);
    else this.putMap(value, storageKey, text);
    this.texts.delete(storageKey);
    this.refreshStatus();
    if (this.status.unsaved > 0) this.schedule(SAVE_DELAY_MS);
  }

  removeItem(storageKey: string): void {
    const value = sharedValueOf(storageKey);
    if (value?.shape === "slot") {
      this.put(slotRecord(value, storageKey), null);
      this.texts.delete(storageKey);
      this.refreshStatus();
      if (this.status.unsaved > 0) this.schedule(SAVE_DELAY_MS);
    } else if (value !== null) this.setItem(storageKey, value.shape === "list" ? "[]" : "{}");
  }

  /** A value the screens read like the others and cannot change: the agency's details for reports. */
  setFixed(storageKey: string, text: string): void {
    if (this.fixed.get(storageKey) === text) return;
    this.fixed.set(storageKey, text);
    this.options.onRemoteChange([storageKey]);
  }

  owns(storageKey: string): boolean {
    return this.fixed.has(storageKey) || sharedValueOf(storageKey) !== null;
  }

  /** The record as the agency has it: null when somebody removed it, undefined when it never had it. */
  dataOf(record: RecordName): RecordData | null | undefined {
    const entry = this.entries.get(entryId(record));
    return entry === undefined || entry.version === null ? undefined : entry.data;
  }

  /** The version the server has of what is shown here; null while that is not saved yet. */
  savedVersionOf(record: RecordName): number | null {
    const entry = this.entries.get(entryId(record));
    return entry === undefined || isDirty(entry) ? null : entry.version;
  }

  /** The member who looks after a record: null for nobody, undefined while that is not known. */
  personOf(record: RecordName): string | null | undefined {
    return this.entries.get(entryId(record))?.person;
  }

  /** Who looks after what, for a file: `${kind}~${key}` to the member, or null for nobody. Records the server has not said it of are left out. */
  peopleOf(): Readonly<Record<string, string | null>> {
    return Object.fromEntries(Array.from(this.entries.values()).flatMap(({ kind, key, data, person }) => (data === null || person === undefined ? [] : [[`${kind}~${key}`, person]])));
  }

  /** Another number whenever somebody else looks after something. subscribe() tells of it. */
  readonly getPeopleVersion = (): number => this.peopleVersion;

  /** Every record as it is shown here, for taking all of it away in a file. What was removed is not among them. */
  records(): NewRecord[] {
    return Array.from(this.entries.values()).flatMap(({ kind, key, data }) => (data === null ? [] : [{ kind, key, data }]));
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  readonly getStatus = (): SyncStatus => this.status;

  dismiss(what: "clash" | "refused"): void {
    this.setStatus({ ...this.status, [what]: null });
  }

  // ------------------------------------------------------------------ lifetime
  /** Reads everything there is. Rejects when it cannot: half a workspace is never shown. */
  async open(): Promise<void> {
    const records = await this.readEverything();
    records.sort((a, b) => a.created_at.localeCompare(b.created_at)).forEach((record) => this.adopt(record));
    this.texts.clear();
    if (!this.isClosed) this.schedule(POLL_MS);
  }

  /** After open(): what the session before this one had not sent yet. A change to something the person no longer sees is let go, and said. */
  takeOver(before: SharedSession): void {
    const unsent = before.unsavedEntries();
    const isGone = (entry: Entry) => entry.saved !== null && !this.entries.has(entryId(entry));
    unsent.filter((entry) => !isGone(entry)).forEach((entry) => {
      const now = this.entries.get(entryId(entry));
      if (now === undefined) this.put(entry, entry.data);
      // Nobody changed it meanwhile, so there is nothing to put together.
      else if (now.version === entry.version) this.keep({ ...entry, person: now.person, refused: null });
      else this.keep(this.combine(entry, now));
    });
    if (unsent.some(isGone)) this.setStatus({ ...this.status, clash: WITH_A_COLLEAGUE });
    this.texts.clear();
    this.refreshStatus();
    if (this.status.unsaved > 0) this.schedule(SAVE_DELAY_MS);
  }

  /** Sends and fetches now. Resolves when that was tried; the status says how it went. */
  sync(): Promise<void> {
    if (this.isClosed || this.status.isOutdated) return Promise.resolve();
    // The one under way may have passed the point where the latest change would have been sent; what it leaves goes with the next.
    if (this.running === null) this.running = this.syncOnce();
    return this.running;
  }

  private async syncOnce(): Promise<void> {
    this.stopTimer();
    try {
      const read = await this.readUnlessTooMuch();
      if (read === "outdated") {
        this.setStatus({ ...this.status, isOutdated: true });
        return;
      }
      await this.sendChanges();
      // Told only now: what the person changed is saved, and what colleagues changed is still missing.
      if (read instanceof ApiError) throw read;
      this.failures = 0;
      this.setStatus({ ...this.status, problem: null, isBehind: false });
    } catch (err) {
      if (err instanceof ApiError && err.status === STATUS_FORBIDDEN) this.end();
      else {
        this.failures += 1;
        this.setStatus({ ...this.status, problem: describeSyncError(err), isBehind: isRefusalForNow(err) || this.failures >= FAILURES_UNTIL_BEHIND });
      }
    } finally {
      this.running = null;
      this.refreshStatus();
      this.schedule(this.nextDelay());
    }
  }

  /** The dashboard is closing. What is not saved yet is sent once more. */
  leave(): void {
    const last = async () => {
      if (this.running !== null) await this.running;
      if (this.status.unsaved > 0) await this.sync();
    };
    void last().finally(() => this.close());
  }

  /** Another session is in its place. Nothing more is sent. */
  close(): void {
    this.isClosed = true;
    this.stopTimer();
    this.listeners.clear();
  }

  /** The person no longer works here. Nothing of the agency's stays behind. */
  end(): void {
    this.isClosed = true;
    this.stopTimer();
    this.entries.clear();
    this.unsaved.clear();
    this.texts.clear();
    this.fixed.clear();
    this.setStatus({ ...ALL_SAVED, isEnded: true });
  }

  // ---------------------------------------------------------------- the records
  /** The only way a record gets in, so what is not saved is always known. */
  private keep(entry: Entry): void {
    const id = entryId(entry);
    this.entries.set(id, entry);
    if (isDirty(entry)) this.unsaved.add(id);
    else this.unsaved.delete(id);
  }

  private unsavedEntries(): Entry[] {
    return Array.from(this.unsaved).flatMap((id) => this.entries.get(id) ?? []);
  }

  // ------------------------------------------------------- stored values as text
  private recordsOf(value: ListValue | MapValue): Entry[] {
    return Array.from(this.entries.values()).filter((entry) => entry.data !== null && isRecordOf(value, entry));
  }

  /** The agency's monthly reports: a record per home, and the ones of whole months from before. */
  private monthlyEntries(): { homes: Entry[]; months: Entry[] } {
    const value = sharedValueOf(MONTHLY_REPORTS_KEY) as ListValue;
    return { homes: Array.from(this.entries.values()).filter((entry) => entry.data !== null && isMonthlyHome(entry)), months: this.recordsOf(value) };
  }

  private putMonthly(text: string): void {
    const { homes, months } = this.monthlyEntries();
    const dataOf = (entry: Entry): RecordData => entry.data ?? {};
    const changes = changesTo(this.getItem(MONTHLY_REPORTS_KEY), text, months.map(dataOf), homes.map(dataOf));
    changes.homes.forEach(({ homeId, data }) => this.put(monthlyHomeRecord(homeId), data));
    changes.months.forEach(({ index, data }) => this.put(months[index], data));
  }

  private buildText(storageKey: string): string | null {
    if (storageKey === MONTHLY_REPORTS_KEY) {
      const { homes, months } = this.monthlyEntries();
      const reports = reportsFrom(months.map(({ data }) => data ?? {}), homes.map(({ data }) => data ?? {}));
      return reports.length === 0 ? null : JSON.stringify(reports);
    }
    const value = sharedValueOf(storageKey);
    if (value === null) return null;
    if (value.shape === "slot") {
      const text = this.entries.get(entryId(slotRecord(value, storageKey)))?.data?.text;
      return typeof text === "string" ? text : null;
    }
    const records = this.recordsOf(value);
    if (value.shape === "list") return records.length === 0 ? null : JSON.stringify(records.map((entry) => entry.data));
    const personal = Object.entries(readMap(this.options.browser.getItem(storageKey))).filter(([part]) => !value.isShared(part));
    const shared = records.flatMap((entry) => {
      const part = partOfMapKey(value, entry.key);
      return part === null ? [] : [[part, entry.data?.value]];
    });
    return JSON.stringify(Object.fromEntries([...personal, ...shared]));
  }

  /** Only what differs from what the screen was shown is a change, and only what it was shown can be removed. */
  private putList(value: ListValue, storageKey: string, text: string): void {
    const shown = new Map(value.parse(this.getItem(storageKey) ?? "[]").map((item) => [value.idOf(item as RecordData), canonical(item)]));
    const next = new Map((JSON.parse(text) as RecordData[]).map((item) => [value.idOf(item), item]));
    next.forEach((item, key) => {
      if (shown.get(key) !== canonical(item)) this.put({ kind: value.kind, key }, item);
    });
    shown.forEach((_, key) => {
      if (!next.has(key)) this.put({ kind: value.kind, key }, null);
    });
  }

  private putMap(value: MapValue, storageKey: string, text: string): void {
    const next = readMap(text);
    const shown = readMap(this.getItem(storageKey));
    const parts = Array.from(new Set([...Object.keys(shown), ...Object.keys(next)]));
    const changed = parts.filter((part) => canonical(shown[part]) !== canonical(next[part]));
    changed.filter(value.isShared).forEach((part) => this.put({ kind: value.kind, key: mapRecordKey(value, part) }, next[part] === undefined ? null : { value: next[part] }));
    if (changed.some((part) => !value.isShared(part))) {
      const personal = Object.entries(next).filter(([part]) => !value.isShared(part));
      this.options.browser.setItem(storageKey, JSON.stringify(Object.fromEntries(personal)));
    }
  }

  private put(record: RecordName, data: RecordData | null): void {
    const entry = this.entries.get(entryId(record)) ?? emptyEntry(record);
    if (canonical(entry.data) === canonical(data)) return;
    this.keep({ ...entry, data, refused: null });
  }

  // --------------------------------------------------------------- the server
  /**
   * A page at a time. The place is moved on only once a page was taken in, so
   * one that failed is asked for again. False when the server says to start
   * again, because the person can see something else now.
   */
  private async readNew(take: (page: readonly RecordState[]) => void): Promise<boolean> {
    for (let hasMore = true; hasMore && !this.isClosed;) {
      const page = await this.options.api.listRecords(this.options.agencyId, this.after, this.view);
      if (this.isClosed) return true;
      if (page.restart) return false;
      take(page.records);
      this.after = page.next_after;
      this.view = page.view;
      hasMore = page.has_more;
    }
    return true;
  }

  /** Takes in what is new. Answers the refusal when too much was read: nothing is known to be removed then, and a change made on an older version is answered with the newer one. */
  private async readUnlessTooMuch(): Promise<"current" | "outdated" | ApiError> {
    try {
      const isCurrent = await this.readNew((page) => this.announce(page.flatMap((record) => this.adopt(record))));
      return isCurrent ? "current" : "outdated";
    } catch (err) {
      if (err instanceof ApiError && err.status === STATUS_TOO_MUCH) return err;
      throw err;
    }
  }

  private async readEverything(): Promise<RecordState[]> {
    for (let read = 0; read < MAX_READS; read += 1) {
      const records: RecordState[] = [];
      this.after = 0;
      this.view = "";
      if (await this.readNew((page) => { records.push(...page); })) return records;
    }
    throw new Error("What this person can see kept changing.");
  }

  /** What somebody did goes before what the dashboard keeps by itself, and otherwise in the order it was done. */
  private nextBatch(): Entry[] {
    let size = 0;
    const waiting = this.unsavedEntries().filter((entry) => entry.refused === null);
    return [...waiting.filter((entry) => !isKeptByItself(entry)), ...waiting.filter(isKeptByItself)]
      .slice(0, MAX_BATCH)
      .filter((entry, index) => {
        size += canonical(entry.data).length;
        return index === 0 || size <= MAX_BATCH_CHARS;
      });
  }

  private async sendChanges(): Promise<void> {
    for (let batch = this.nextBatch(); batch.length > 0 && !this.isClosed; batch = this.nextBatch()) {
      const changes = batch.map((entry): RecordChange => ({ kind: entry.kind, key: entry.key, data: entry.data, base_version: entry.saved === null ? null : entry.version }));
      const { results } = await this.options.api.saveRecords(this.options.agencyId, changes);
      if (this.isClosed) return;
      const changed = batch.flatMap((sent, index) => {
        const result = results[index];
        const entry = this.entries.get(entryId(sent)) ?? sent;
        if (result?.current) return this.adopt(result.current);
        if (typeof result?.version === "number") {
          this.keep({ ...entry, saved: sent.data, version: result.version });
          this.setPerson(sent, result.assigned_to);
        } else {
          // Changed again meanwhile: the newer one is tried in its own right.
          if (canonical(entry.data) === canonical(sent.data)) this.keep({ ...entry, refused: result?.refused ?? "It was not accepted." });
          this.setStatus({ ...this.status, refused: result?.refused ?? "It was not accepted." });
        }
        return [];
      });
      this.announce(changed);
      this.refreshStatus();
      // Refused for a version this page has already: sending it again at once would never end.
      const isStuck = batch.every((sent, index) => results[index]?.current && this.entries.get(entryId(sent))?.version === sent.version);
      if (isStuck) throw new Error("The changes and the agency's records do not match yet.");
    }
  }

  /** Takes in a record from the server. Answers its name when what is shown here changed. */
  private adopt(remote: RecordState): string[] {
    const record: RecordName = { kind: remote.kind, key: remote.key };
    const entry = this.entries.get(entryId(record)) ?? emptyEntry(record);
    if (entry.version !== null && remote.version < entry.version) return [];
    // Work can go to somebody else without a change to what is in it.
    if (remote.version === entry.version) {
      this.setPerson(record, remote.assigned_to);
      return [];
    }
    const next = this.combine(entry, { data: remote.data, version: remote.version, person: entry.person });
    this.keep(next);
    this.setPerson(record, remote.assigned_to);
    return canonical(next.data) === canonical(entry.data) ? [] : [storageKeyOf(record, this.options.accountId)];
  }

  private setPerson(record: RecordName, person: string | null | undefined): void {
    const entry = this.entries.get(entryId(record));
    if (entry === undefined || person === undefined || entry.person === person) return;
    this.keep({ ...entry, person });
    this.peopleVersion += 1;
    this.listeners.forEach((listener) => listener());
  }

  private combine(entry: Entry, remote: Pick<Entry, "data" | "version" | "person">): Entry {
    const taken: Entry = { ...entry, data: remote.data, saved: remote.data, version: remote.version, person: remote.person, refused: null };
    if (!isDirty(entry)) return taken;
    const { noun, rule, clash } = spokenOf(entry);
    const say = (text: string) => { if (noun !== null) this.setStatus({ ...this.status, clash: text }); };
    if (remote.data === null) {
      // Not known here before it was removed there: this one is new, and stays.
      if (entry.saved === null) return { ...taken, data: entry.data };
      if (entry.data !== null) say(`A colleague removed a ${noun} while you were changing it, so your change was not kept.`);
      return taken;
    }
    if (entry.data === null) {
      say(`A colleague changed a ${noun} while you were removing it, so it was kept. Remove it again if you still want to.`);
      return taken;
    }
    // What reading a record fills in is no change of anybody's, in an older one or in one that is new on both sides.
    const theirs = asRead(entry, remote.data);
    const base = asRead(entry, entry.saved ?? { id: entry.data.id });
    const both = mergeRecords(base, entry.data, theirs, rule);
    const { data: merged, isClash } = entry.kind === "listing" ? settleListing(both, base, entry.data, theirs) : both;
    const data = entry.kind === "valuation" ? settleValuation(merged, entry.data, theirs) : merged;
    if (isClash) say(clash);
    if (isCut(data, asRead(entry, data))) say(`You and a colleague both added to a ${noun}, and it now holds more than it can. The last ones added are left out, so please check it.`);
    return { ...taken, data };
  }

  private announce(storageKeys: readonly string[]): void {
    if (storageKeys.length === 0) return;
    const names = Array.from(new Set(storageKeys));
    names.forEach((name) => this.texts.delete(name));
    this.options.onRemoteChange(names);
  }

  // ------------------------------------------------------------- status and time
  private refreshStatus(): void {
    if (this.status.isEnded) return;
    // What was refused and has been put right since is no longer worth a warning.
    const refused = this.status.refused !== null && this.unsavedEntries().some((entry) => entry.refused !== null) ? this.status.refused : null;
    this.setStatus({ ...this.status, unsaved: this.unsaved.size, refused });
  }

  private setStatus(next: SyncStatus): void {
    if (canonical(next) === canonical(this.status)) return;
    this.status = next;
    this.listeners.forEach((listener) => listener());
  }

  private nextDelay(): number {
    if (this.status.problem !== null) return RETRY_MS[Math.min(this.failures, RETRY_MS.length) - 1];
    return this.nextBatch().length > 0 ? SAVE_DELAY_MS : POLL_MS;
  }

  private schedule(delay: number): void {
    this.stopTimer();
    if (!this.isClosed && !this.status.isOutdated && this.running === null) this.timer = setTimeout(() => { if (!this.isResting()) void this.sync(); }, delay);
  }

  /** Out of sight with nothing to send. The server's database can sleep meanwhile. */
  private isResting(): boolean {
    return this.options.isHidden?.() === true && this.nextBatch().length === 0;
  }

  private stopTimer(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}
