"use client";

/**
 * components/dashboard/personal/agency/PlanPart.tsx
 *
 * The agency's subscription, for an owner. It is only there when the service
 * sends one, which it does only where billing is switched on. A card is never
 * typed in here: paying, changing the card and cancelling happen on Stripe's
 * own page. What is paid changes nothing about what anybody can open.
 */

import { useEffect, useState } from "react";
import type { AgencyApi, AgencyBilling } from "../../../../lib/api/agency";
import { describeRequestError } from "../../../../lib/api/client";
import { formatMoment } from "../../../../lib/sourceMeta";
import { useAgencyAccount } from "../../agency/AgencyAccountProvider";
import { SecondaryButton } from "../../cards";
import { COLORS, TYPE } from "../../theme";
import { PrimaryButton } from "../../ui";
import Part from "../Part";

const BODY = { ...TYPE.body, color: COLORS.inkMuted } as const;
const STATUS = { ...TYPE.body, color: COLORS.ink } as const;
const PAYMENT_HOSTS: readonly string[] = ["checkout.stripe.com", "billing.stripe.com"];
const CENTS = 100;

/** Set by the service in the address it lets Stripe send the owner back to. */
const RETURN_PARAM = "billing";
const PAID = "done";
/** Stripe tells the service a moment after it sends the owner back, so the answer is asked for again a few times. */
const READ_AGAIN_MS = 3_000;
const MAX_READS = 5;

const priceText = (cents: number): string => (cents / CENTS).toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: cents % CENTS === 0 ? 0 : 2, maximumFractionDigits: 2 });
const onDay = (time: string | null | undefined, before: string): string => {
  const day = formatMoment(time);
  return day === null ? "" : `${before} ${day}`;
};

function isPaymentPage(address: string): boolean {
  try {
    const { protocol, hostname } = new URL(address);
    return protocol === "https:" && PAYMENT_HOSTS.includes(hostname);
  } catch {
    return false;
  }
}

/** Takes the note out of the address, so opening Settings later does not wait for a payment again. */
function forgetReturn(): void {
  const params = new URLSearchParams(window.location.search);
  if (!params.has(RETURN_PARAM)) return;
  params.delete(RETURN_PARAM);
  const query = params.toString();
  window.history.replaceState(null, "", `${window.location.pathname}${query === "" ? "" : `?${query}`}${window.location.hash}`);
}

/** Reads the subscription again while a payment or a change is on its way. */
function useReturn(state: AgencyBilling["state"]) {
  const { retry } = useAgencyAccount();
  const [cameBack] = useState(() => new URLSearchParams(window.location.search).get(RETURN_PARAM));
  const [reads, setReads] = useState(0);
  const isPaid = cameBack === PAID && state !== "active";
  const isUnsettled = state === "confirming" || isPaid || (cameBack !== null && cameBack !== PAID);
  const isReading = isUnsettled && reads < MAX_READS;
  useEffect(() => {
    if (!isReading) return undefined;
    const timer = window.setTimeout(() => {
      retry();
      setReads((count) => count + 1);
    }, READ_AGAIN_MS);
    return () => window.clearTimeout(timer);
  }, [isReading, reads, retry]);
  // While a payment is not confirmed the note stays: after a reload, "Subscribe" must not be offered as if nothing was paid.
  useEffect(() => { if (!isPaid) forgetReturn(); }, [isPaid]);
  return { isPaid, isReading };
}

interface Wording {
  text: string;
  /** Null where there is nothing to do but wait. */
  button: string | null;
}

function wordingOf(billing: AgencyBilling, seatLimit: number | null, isPaid: boolean, isReading: boolean): Wording {
  const waiting = { text: isReading ? "Your payment is being confirmed." : "Your payment is not confirmed yet. Reload this page in a few minutes.", button: null };
  switch (billing.state) {
    case "confirming": return waiting;
    case "none": return isPaid ? waiting : { text: `Evalative for Agencies, ${priceText(billing.price_cents)} a month, ${seatLimit === null ? "for any number of people" : `up to ${seatLimit} people`}.`, button: "Subscribe" };
    case "ended": return isPaid ? waiting : { text: `Your subscription ended${onDay(billing.ends_on, " on")}.`, button: "Subscribe again" };
    case "active": return { text: `Evalative for Agencies, ${priceText(billing.price_cents)} a month.${billing.renews_on ? ` Renews${onDay(billing.renews_on, " on")}.` : ""}`, button: "Manage or cancel" };
    case "payment_failed": return { text: `Your payment${onDay(billing.payment_failed_on, " on")} did not go through. Update your card. Your workspace keeps working.`, button: "Update card" };
    case "ending": return { text: `Canceled.${billing.ends_on ? ` Runs${onDay(billing.ends_on, " until")}.` : ""}`, button: "Manage" };
  }
}

/** Goes to Stripe's page, once everything here is saved. */
function usePaymentPage() {
  const { api, session, state } = useAgencyAccount();
  const agencyId = state?.agency?.id;
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const open = async (ask: (api: AgencyApi, agencyId: string) => Promise<{ url: string }>) => {
    if (isBusy || api === null || agencyId === undefined) return;
    setIsBusy(true);
    setProblem(null);
    try {
      await session?.sync();
      // No longer in this agency: the page says so, and nothing is paid for another one.
      if (session?.getStatus().isEnded) return;
      const { url } = await ask(api, agencyId);
      if (isPaymentPage(url)) window.location.assign(url);
      else setProblem("The payment page could not be opened. Nothing was charged.");
    } catch (err) {
      setProblem(describeRequestError(err));
    } finally {
      setIsBusy(false);
    }
  };
  return { open, isBusy, problem };
}

export default function PlanPart({ billing, seatLimit }: { billing: AgencyBilling; seatLimit: number | null }) {
  const { isPaid, isReading } = useReturn(billing.state);
  const { open, isBusy, problem } = usePaymentPage();
  const { text, button } = wordingOf(billing, seatLimit, isPaid, isReading);
  const isNew = billing.state === "none" || billing.state === "ended";
  const canGo = isNew ? billing.can_subscribe : billing.can_manage;
  const Button = isNew ? PrimaryButton : SecondaryButton;
  return (
    <Part title="Plan">
      <p role="status" style={STATUS}>{text}</p>
      {billing.is_test && <p style={BODY}>Test mode. No real money is charged.</p>}
      {button !== null && canGo && (
        <div><Button size="md" isBusy={isBusy} onClick={() => void open((api, agencyId) => (isNew ? api.startCheckout(agencyId) : api.openBilling(agencyId)))}>{isBusy ? "Opening…" : button}</Button></div>
      )}
      {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
    </Part>
  );
}
