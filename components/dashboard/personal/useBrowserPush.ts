"use client";

/**
 * components/dashboard/personal/useBrowserPush.ts
 *
 * Whether this browser shows notifications for the person signed in, and
 * turning that on and off (lib/browserPush.ts).
 */

import { useAuth } from "@clerk/nextjs";
import { useCallback, useEffect, useState } from "react";
import { useAccountService } from "../../../lib/api/accountService";
import { ApiError } from "../../../lib/api/client";
import { addPushSubscription, removePushSubscription } from "../../../lib/api/notificationSettings";
import { isPushSupported, readPushStatus, turnPushOff, turnPushOn, type PushStatus } from "../../../lib/browserPush";

const UNANSWERED = "Your browser asked for permission and got no answer, so nothing was turned on.";
const FAILED_ON = "Notifications could not be turned on in this browser. Try again.";
const FAILED_OFF = "Notifications could not be turned off in this browser. Try again.";

export interface BrowserPush {
  /** Null until it is known, and where this browser or the service cannot do it. */
  status: PushStatus | null;
  isBusy: boolean;
  problem: string | null;
  turnOn: () => Promise<void>;
  turnOff: () => Promise<void>;
}

/** `publicKey` is null where the service cannot send to browsers. */
export function useBrowserPush(publicKey: string | null): BrowserPush {
  const { userId } = useAuth();
  const { getToken } = useAccountService();
  const [status, setStatus] = useState<PushStatus | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const isPossible = publicKey !== null && Boolean(userId);

  useEffect(() => {
    if (!isPossible || !userId || !isPushSupported()) return undefined;
    let isCurrent = true;
    const read = () => {
      // A browser that cannot say is offered the button, which then says what is wrong.
      readPushStatus(userId).catch((): PushStatus => "off").then((next) => { if (isCurrent) setStatus(next); });
    };
    read();
    // It may have been allowed or blocked in the browser's own settings meanwhile.
    window.addEventListener("focus", read);
    return () => {
      isCurrent = false;
      window.removeEventListener("focus", read);
    };
  }, [isPossible, userId]);

  const attempt = useCallback(async (failure: string, change: () => Promise<PushStatus>): Promise<PushStatus | null> => {
    setProblem(null);
    setIsBusy(true);
    try {
      const next = await change();
      setStatus(next);
      return next;
    } catch (err) {
      setProblem(err instanceof ApiError ? `${failure} ${err.message}` : failure);
      return null;
    } finally {
      setIsBusy(false);
    }
  }, []);

  const turnOn = useCallback(async () => {
    if (publicKey === null || !userId) return;
    const next = await attempt(FAILED_ON, () => turnPushOn(userId, publicKey, (endpoint) => addPushSubscription(getToken, endpoint)));
    if (next === "off") setProblem(UNANSWERED);
  }, [attempt, getToken, publicKey, userId]);

  const turnOff = useCallback(async () => {
    await attempt(FAILED_OFF, () => turnPushOff((endpoint) => removePushSubscription(getToken, endpoint)));
  }, [attempt, getToken]);

  return { status: isPossible ? status : null, isBusy, problem, turnOn, turnOff };
}
