"use client";

/**
 * lib/api/hooks.ts
 *
 * SWR-based hooks over lib/api/client.ts. Centralized here so
 * data_sync_status polling (useProperty) and the dashboard panels that
 * read real backend data share one cache and one retry/refresh policy
 * instead of each component re-implementing its own fetch-in-useEffect,
 * per rules/ecc/react/patterns.md's "Never fetch in a useEffect when a
 * real cache library is available."
 */

import { useAuth } from "@clerk/nextjs";
import type { TopicKey } from "../agencyAssistant/types";
import { getAssistantAi, readQuestion, rewriteMessage, type RewriteStyle } from "./assistant";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import useSWR, { unstable_serialize, useSWRConfig, type Key, type SWRConfiguration, type SWRResponse } from "swr";
import {
  ApiError,
  SYNC_POLL_MAX_MS,
  type GetToken,
  type Alert,
  type DecisionJournalEntry,
  type InvestmentMetrics,
  type MarketIntelligence,
  type NotificationList,
  type PortfolioProperty,
  type PortfolioSummary,
  type Property,
  type PropertyMarketData,
  type ValuationReport,
  createMortgageRateAlert,
  createPropertyAlert,
  deleteAlert,
  getAlerts,
  getDecisionJournal,
  getInvestmentMetrics,
  getMarketIntelligence,
  getNotifications,
  getPortfolio,
  getProperty,
  getPropertyMarketData,
  getValuationReport,
  listProperties,
  markAllNotificationsRead,
  markNotificationRead,
  nextSyncPollInterval,
  shouldRetryRequest,
  updatePortfolioGroup,
} from "./client";
import { getProfit, saveProfit, type ProfitChange } from "./profit";
import type { ProfitRecords } from "../profit/types";
import { NOT_SWITCHED_ON, useAccountService } from "./accountService";
import { askWholeAfter, getLeadSettings, getLeadSummary, readTimedLeads, type LeadList, type LeadListStatus, type LeadSettings, type LeadSummary, type TimedLeadList } from "./leads";
import { SampleAnswersContext } from "./sampleAnswers";
import { getPresentationLinks, type PresentationLink } from "./presentationLinks";
import { getNotificationSettings, updateNotificationSetting, type NotificationChannel, type NotificationSettings } from "./notificationSettings";
import { withAllNotificationsRead, withNotificationRead } from "../notifications";

/** Cache keys of the account-wide lists, for re-reading them after a change made elsewhere. */
export const PROPERTIES_KEY = "properties:list";
export const PROPERTY_DETAIL_KEY = "properties:detail";
export const PORTFOLIO_KEY = "portfolio:summary";
const NOTIFICATIONS_KEY = "notifications:list";
const NOTIFICATION_SETTINGS_KEY = "notifications:settings";
/** Every list of leads and the summary start with this one, so a change to a lead reads them all again. */
const LEADS_KEY = "agency:leads";
const PROFIT_KEY = "agency:profit";
const PRESENTATION_LINKS_KEY = "agency:presentation-links";
const LEAD_SETTINGS_KEY = "agency:lead-settings";

/** A failed request is asked again this many times, then the error stands until the user retries. */
const ERROR_RETRY_COUNT = 2;
/**
 * Identical requests inside this window share one call. It must stay below
 * SWR's error-retry delay (5 s and up), or a retry would be answered by the
 * failure it is retrying.
 */
const DEDUPING_INTERVAL_MS = 4000;
/** The sync poll runs every 4 s, so its own window has to be shorter than that. */
const SYNC_POLL_DEDUPING_MS = 2000;

/**
 * The one request policy for the workspace, given to <SWRConfig> in
 * PremiumDashboard: bounded retries, none for errors that cannot fix
 * themselves, and no refetch every time the tab regains focus (this data
 * changes daily at most; what colleagues change is read again by
 * useRereadOnReturn below). Coming back online still revalidates.
 *
 * keepPreviousData is deliberately left off: it would keep showing one
 * property's figures under another property's key, and after disconnecting.
 */
export const SWR_DEFAULTS: SWRConfiguration = {
  revalidateOnFocus: false,
  dedupingInterval: DEDUPING_INTERVAL_MS,
  errorRetryCount: ERROR_RETRY_COUNT,
  shouldRetryOnError: shouldRetryRequest,
};

/** The answer to every request while the service is off. */
const NOT_ASKED = { data: undefined, error: NOT_SWITCHED_ON, isLoading: false, isValidating: false } as const;

/**
 * useSWR for the account service. While the service is off nothing is sent
 * and the answer is there on the first render; a null key still means that
 * nobody asked.
 */
function useAccountRequest<T>(key: Key, load: (getToken: GetToken) => Promise<T>, options?: SWRConfiguration<T>): SWRResponse<T> {
  const { isOn, getToken } = useAccountService();
  const request = useSWR<T>(isOn ? key : null, () => load(getToken), options);
  return isOn || key === null ? request : { ...NOT_ASKED, mutate: request.mutate };
}

/** What a colleague can have changed since the person last looked: the looked-up homes, the leads, and what the bell lists. */
const REREAD_KEYS: readonly unknown[] = [PROPERTIES_KEY, PROPERTY_DETAIL_KEY, PORTFOLIO_KEY, NOTIFICATIONS_KEY, LEADS_KEY, PROFIT_KEY];
const REREAD_AFTER_MS = 60_000;

/** Reads those again when the person comes back to the tab, at most once a minute. */
export function useRereadOnReturn(isOn: boolean): void {
  const { mutate } = useSWRConfig();
  const readAt = useRef(0);
  useEffect(() => {
    if (!isOn) return undefined;
    readAt.current = Date.now();
    const onReturn = () => {
      if (document.hidden || Date.now() - readAt.current < REREAD_AFTER_MS) return;
      readAt.current = Date.now();
      void mutate((key) => REREAD_KEYS.includes(Array.isArray(key) ? key[0] : key));
    };
    document.addEventListener("visibilitychange", onReturn);
    window.addEventListener("focus", onReturn);
    return () => {
      document.removeEventListener("visibilitychange", onReturn);
      window.removeEventListener("focus", onReturn);
    };
  }, [isOn, mutate]);
}

export function useProperties() {
  const { data, error, isLoading, mutate } = useAccountRequest<Property[]>(PROPERTIES_KEY, listProperties);
  return { properties: data, error, isLoading, refresh: mutate };
}

export function useProperty(propertyId: string | undefined) {
  // A polling window is one property id plus one attempt. The ref holds when
  // the current one opened; the state holds which one has run out.
  const pollWindowRef = useRef<{ key: string | null; startedAt: number }>({ key: null, startedAt: 0 });
  const [pollAttempt, setPollAttempt] = useState(0);
  const [stalledWindow, setStalledWindow] = useState<string | null>(null);
  const windowKey = propertyId ? `${propertyId}:${pollAttempt}` : null;
  // A window that has not been stamped yet (first render with data) has used none of its time.
  const elapsedInWindow = () => (pollWindowRef.current.key === windowKey ? Date.now() - pollWindowRef.current.startedAt : 0);

  const { data, error, isLoading, isValidating, mutate } = useAccountRequest<Property>(
    propertyId ? [PROPERTY_DETAIL_KEY, propertyId] : null,
    (getToken) => getProperty(getToken, propertyId as string),
    {
      dedupingInterval: SYNC_POLL_DEDUPING_MS,
      // Keep polling while the initial RentCast sync is still in flight
      // (tasks/celery_app.py's sync_property_data) -- stop once it lands
      // on a terminal status, or once it has been pending for
      // SYNC_POLL_MAX_MS, so this is never an indefinite poll.
      refreshInterval: (latest) =>
        stalledWindow !== null && stalledWindow === windowKey ? 0 : nextSyncPollInterval(latest?.data_sync_status, elapsedInWindow()),
    },
  );

  const isPending = data?.data_sync_status === "pending";

  useEffect(() => {
    if (!windowKey || !isPending) return;
    pollWindowRef.current = { key: windowKey, startedAt: Date.now() };
    const timer = window.setTimeout(() => setStalledWindow(windowKey), SYNC_POLL_MAX_MS);
    return () => window.clearTimeout(timer);
  }, [windowKey, isPending]);

  /** Read the property again and, if its sync is still pending, poll for another window. */
  const resumePolling = useCallback(() => {
    setPollAttempt((attempt) => attempt + 1);
    return mutate();
  }, [mutate]);

  return {
    property: data,
    error,
    isLoading,
    isValidating,
    refresh: mutate,
    /** The sync has been pending for the whole polling window and polling has stopped. */
    isSyncStalled: isPending && stalledWindow !== null && stalledWindow === windowKey,
    resumePolling,
  };
}

export function usePropertyMarketData(propertyId: string | undefined, isSynced: boolean) {
  const { data, error, isLoading, mutate } = useAccountRequest<PropertyMarketData>(
    propertyId && isSynced ? ["properties:market-data", propertyId] : null,
    (getToken) => getPropertyMarketData(getToken, propertyId as string),
  );
  return { marketData: data, error, isLoading, refresh: mutate };
}

export function useInvestmentMetrics(propertyId: string | undefined, isSynced: boolean, downPaymentPct?: number) {
  const { data, error, isLoading, mutate } = useAccountRequest<InvestmentMetrics>(
    propertyId && isSynced ? ["properties:investment-metrics", propertyId, downPaymentPct] : null,
    (getToken) => getInvestmentMetrics(getToken, propertyId as string, downPaymentPct),
    {
      // A 409 ("no rent estimate yet") is an expected, common steady
      // state right after connecting -- not a transient failure worth
      // SWR's default exponential-backoff retries.
      shouldRetryOnError: (err) => !(err instanceof ApiError && err.status === 409),
    },
  );
  return { metrics: data, error, isLoading, refresh: mutate };
}

export function useMarketIntelligence(propertyId: string | undefined, isSynced: boolean) {
  const { data, error, isLoading, mutate } = useAccountRequest<MarketIntelligence>(
    propertyId && isSynced ? ["properties:market-intelligence", propertyId] : null,
    (getToken) => getMarketIntelligence(getToken, propertyId as string),
  );
  return { marketIntelligence: data, error, isLoading, refresh: mutate };
}

export function useValuationReport(propertyId: string | undefined, isSynced: boolean) {
  const { data, error, isLoading, mutate } = useAccountRequest<ValuationReport>(
    propertyId && isSynced ? ["properties:valuation-report", propertyId] : null,
    (getToken) => getValuationReport(getToken, propertyId as string),
  );
  return { valuationReport: data, error, isLoading, refresh: mutate };
}

export function usePortfolio() {
  const { getToken } = useAccountService();
  const { data, error, isLoading, mutate } = useAccountRequest<PortfolioSummary>(PORTFOLIO_KEY, getPortfolio);

  async function setPortfolioGroup(propertyId: string, portfolioGroup: string | null): Promise<PortfolioProperty> {
    const updated = await updatePortfolioGroup(getToken, propertyId, portfolioGroup);
    await mutate();
    return updated;
  }

  return { portfolio: data, error, isLoading, refresh: mutate, setPortfolioGroup };
}

export function useAlerts() {
  const { getToken } = useAccountService();
  const { data, error, isLoading, mutate } = useAccountRequest<Alert[]>("alerts:list", getAlerts);

  async function addPropertyAlert(propertyId: string, alertType: "price_change" | "rent_change", thresholdPct: number) {
    await createPropertyAlert(getToken, propertyId, alertType, thresholdPct);
    await mutate();
  }

  async function addMortgageRateAlert(targetRatePct: number, direction: "at_or_below" | "at_or_above") {
    await createMortgageRateAlert(getToken, targetRatePct, direction);
    await mutate();
  }

  async function removeAlert(alertId: string) {
    await deleteAlert(getToken, alertId);
    await mutate();
  }

  return { alerts: data, error, isLoading, refresh: mutate, addPropertyAlert, addMortgageRateAlert, removeAlert };
}

/**
 * How often an open dashboard re-reads notifications by itself. They are also
 * read when the person comes back to the tab or opens the list. The backend's
 * database sleeps when nobody asks: reading more often would only keep it
 * awake, and use up its free hours.
 */
const NOTIFICATIONS_REFRESH_MS = 60 * 60 * 1000;

/**
 * The signed-in user's notifications. Makes no request at all until Clerk
 * says someone is signed in, so a signed-out preview never calls the API.
 * Marking read shows at once, then the list is re-read; if the server
 * refuses, the list goes back to what it was and the call rejects.
 */
export function useNotifications(options: { limit?: number } = {}) {
  const { isSignedIn } = useAuth();
  const { getToken } = useAccountService();
  const limit = options.limit;
  const { data, error, isLoading, mutate } = useAccountRequest<NotificationList>(
    isSignedIn ? [NOTIFICATIONS_KEY, limit ?? null] : null,
    (getToken) => getNotifications(getToken, { limit }),
    { refreshInterval: NOTIFICATIONS_REFRESH_MS },
  );

  const markRead = useCallback(
    async (notificationId: string) => {
      const readAt = new Date().toISOString();
      await mutate(
        async (current) => {
          await markNotificationRead(getToken, notificationId);
          return current ? withNotificationRead(current, notificationId, readAt) : current;
        },
        {
          optimisticData: (current) => (current ? withNotificationRead(current, notificationId, readAt) : (current as unknown as NotificationList)),
          rollbackOnError: true,
          revalidate: true,
        },
      );
    },
    [getToken, mutate],
  );

  const markAllRead = useCallback(async () => {
    const readAt = new Date().toISOString();
    await mutate(
      async (current) => {
        await markAllNotificationsRead(getToken);
        return current ? withAllNotificationsRead(current, readAt) : current;
      },
      {
        optimisticData: (current) => (current ? withAllNotificationsRead(current, readAt) : (current as unknown as NotificationList)),
        rollbackOnError: true,
        revalidate: true,
      },
    );
  }, [getToken, mutate]);

  return { notifications: data, error, isLoading, isEnabled: Boolean(isSignedIn), refresh: mutate, markRead, markAllRead };
}

/** Reads the list of notifications again, after something that writes one. */
export function useRereadNotifications(): () => Promise<unknown> {
  const { mutate } = useSWRConfig();
  return useCallback(() => mutate((key) => Array.isArray(key) && key[0] === NOTIFICATIONS_KEY), [mutate]);
}

/** How the signed-in user is told about each kind of news. A change resolves once the server has taken it. */
export function useNotificationSettings() {
  const { isSignedIn } = useAuth();
  const { getToken } = useAccountService();
  const { data, error, mutate } = useAccountRequest<NotificationSettings>(isSignedIn ? NOTIFICATION_SETTINGS_KEY : null, getNotificationSettings);
  const change = useCallback(
    async (kind: string, channel: NotificationChannel, isOn: boolean) => {
      await mutate(await updateNotificationSetting(getToken, kind, channel, isOn), { revalidate: false });
    },
    [getToken, mutate],
  );
  return { settings: data, error, refresh: mutate, change };
}

/** How often an open dashboard asks about leads. Asking is also what passes on one that nobody answered in time. */
const LEADS_REFRESH_MS = 60_000;

export type { TimedLeadList } from "./leads";

const leadsRefresh = (latest: LeadList | undefined): number => (latest && !latest.is_on && latest.unanswered_count === 0 ? NOTIFICATIONS_REFRESH_MS : LEADS_REFRESH_MS);

/**
 * The agency's leads the person may see. `agencyId` is null for somebody who
 * works in no agency, and nothing is asked then. The open ones are asked for
 * every minute while the page is in sight and there can be any; the others
 * are read again after a change. A service without leads answers 404 once,
 * and is left alone. The sample's own are there at once, and nothing is asked.
 * Each screen that asks has its own timer: pass false where another one that
 * is always there keeps the list up to date. What is asked names the version
 * of the list that this store holds for the same agency and status, so a list
 * that was cleared, or is another account's, is never named.
 */
export function useLeads(agencyId: string | null, status: LeadListStatus = "open", isTimed = true) {
  const sample = useContext(SampleAnswersContext);
  const { cache } = useSWRConfig();
  const key = agencyId === null || sample !== null ? null : [LEADS_KEY, agencyId, status];
  // A number, not a function: SWR asks a function once and then waits that long, whatever the first answer says.
  const [everyMs, setEveryMs] = useState(LEADS_REFRESH_MS);
  const { data, error, isLoading, mutate } = useAccountRequest<TimedLeadList>(
    key,
    (getToken) => readTimedLeads(getToken, agencyId as string, status, cache.get(unstable_serialize(key))?.data as TimedLeadList | undefined),
    {
      refreshInterval: status === "open" && isTimed ? everyMs : 0,
      // A timer is running: a service that is down for a while is asked again until it answers.
      onErrorRetry: (_err, _key, _config, revalidate, { retryCount }) => void window.setTimeout(() => void revalidate({ retryCount }), LEADS_REFRESH_MS),
    },
  );
  useEffect(() => setEveryMs(leadsRefresh(data)), [data]);
  return { list: sample !== null && agencyId !== null ? sample.leads[status] : data, error, isLoading, refresh: mutate };
}

export interface AssistantAi {
  /** Which question a sentence asks; null for none of them. */
  read: ((question: string) => Promise<TopicKey | null>) | null;
  rewrite: ((text: string, style: RewriteStyle) => Promise<string>) | null;
}
const NO_AI: AssistantAi = { read: null, rewrite: null };

/** The AI of the Assistant, where the service has one. The sample never asks. */
export function useAssistantAi(agencyId: string | null): AssistantAi {
  const { getToken } = useAccountService();
  const isSample = useContext(SampleAnswersContext) !== null;
  const id = isSample ? null : agencyId;
  const { data } = useAccountRequest(id === null ? null : ["agency:assistant", id], (token) => getAssistantAi(token, id as string), { shouldRetryOnError: false, revalidateOnFocus: false });
  if (id === null || data?.is_on !== true) return NO_AI;
  return {
    read: async (question) => (await readQuestion(getToken, id, question)).topic,
    rewrite: async (text, style) => (await rewriteMessage(getToken, id, text, style)).text,
  };
}

/** Reads every list of leads and the response times again, whole, after a change to a lead or to who takes them. */
export function useRereadLeads(): () => Promise<unknown> {
  const { cache, mutate } = useSWRConfig();
  return useCallback(() => {
    // Every answer in the store: only the lists of leads are ever looked up there.
    Array.from(cache.keys()).forEach((key) => {
      const data: unknown = cache.get(key)?.data;
      if (typeof data === "object" && data !== null) askWholeAfter(data);
    });
    return mutate((key) => Array.isArray(key) && key[0] === LEADS_KEY);
  }, [cache, mutate]);
}

/** How fast each agent answered. Owners only: pass null for anybody else. */
export function useLeadSummary(agencyId: string | null) {
  const sample = useContext(SampleAnswersContext);
  const { data, error, isLoading, mutate } = useAccountRequest<LeadSummary>(agencyId === null || sample !== null ? null : [LEADS_KEY, agencyId, "summary"], (getToken) => getLeadSummary(getToken, agencyId as string));
  return { summary: sample !== null && agencyId !== null ? sample.leadSummary : data, error, isLoading, refresh: mutate };
}

/** How leads are handed out. A change is made with lib/api/leads.ts, and `show` puts the settings it answers with on the screen. */
export function useLeadSettings(agencyId: string | null) {
  const { data, error, isLoading, mutate } = useAccountRequest<LeadSettings>(agencyId === null ? null : [LEAD_SETTINGS_KEY, agencyId], (getToken) => getLeadSettings(getToken, agencyId as string));
  const reread = useRereadLeads();
  const show = useCallback(
    async (settings: LeadSettings) => {
      await mutate(settings, { revalidate: false });
      void reread();
    },
    [mutate, reread],
  );
  return { settings: data, error, isLoading, refresh: mutate, show };
}

export function useDecisionJournal(propertyId: string | undefined) {
  const { data, error, isLoading, mutate } = useAccountRequest<DecisionJournalEntry[]>(
    propertyId ? ["properties:decision-journal", propertyId] : null,
    (getToken) => getDecisionJournal(getToken, propertyId as string),
  );
  return { entries: data, error, isLoading, refresh: mutate };
}

/** The deals, splits and costs behind each agent's profit. Owners only: pass null for anybody else, and nothing is asked. */
export function useProfit(agencyId: string | null) {
  const { getToken } = useAccountService();
  const sample = useContext(SampleAnswersContext);
  const { data, error, isLoading, mutate } = useAccountRequest<ProfitRecords>(agencyId === null || sample !== null ? null : [PROFIT_KEY, agencyId], (token) => getProfit(token, agencyId as string));
  /** Resolves once everything shown includes the change. After a refusal the list is read again: usually another owner was first. */
  const save = useCallback(
    async (changes: readonly ProfitChange[]): Promise<void> => {
      if (agencyId === null) return;
      if (sample !== null) return void (await sample.saveProfit(changes));
      try {
        await mutate(await saveProfit(getToken, agencyId, changes), { revalidate: false });
      } catch (err) {
        await mutate();
        throw err;
      }
    },
    [agencyId, getToken, mutate, sample],
  );
  return { records: sample !== null && agencyId !== null ? sample.profit : data, error, isLoading, refresh: mutate, save };
}

/** The private links of one presentation that work now. Null for a person without an agency. */
export function usePresentationLinks(agencyId: string | null, valuationId: string) {
  const { getToken } = useAccountService();
  const { data, error, isLoading, mutate } = useAccountRequest<PresentationLink[]>(
    agencyId === null ? null : [PRESENTATION_LINKS_KEY, agencyId, valuationId],
    (token) => getPresentationLinks(token, agencyId as string, valuationId),
  );
  return { links: data, error, isLoading, getToken, refresh: mutate };
}
