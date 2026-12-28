"use client";

import { useRef, useState } from "react";
import { useAccountService } from "../../../../lib/api/accountService";
import { describeRequestError, type GetToken } from "../../../../lib/api/client";
import { useLeadSettings } from "../../../../lib/api/hooks";
import type { LeadSettings } from "../../../../lib/api/leads";
import { useAgencyAccount } from "../../agency/AgencyAccountProvider";

export interface LeadAction {
  /** Makes one change at a time and shows the settings it answers with. True when it was saved. */
  act: (change: (getToken: GetToken, agencyId: string) => Promise<LeadSettings>) => Promise<boolean>;
  isBusy: boolean;
  problem: string | null;
}

/** A change to the lead settings with the wait and what went wrong, for showing beside the control that made it. */
export function useLeadAction(): LeadAction {
  const { getToken } = useAccountService();
  const { state } = useAgencyAccount();
  const agencyId = state?.agency?.id ?? null;
  const { show } = useLeadSettings(agencyId);
  const isRunning = useRef(false);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const act: LeadAction["act"] = async (change) => {
    if (isRunning.current || agencyId === null) return false;
    isRunning.current = true;
    setIsBusy(true);
    setProblem(null);
    try {
      await show(await change(getToken, agencyId));
      return true;
    } catch (err) {
      setProblem(`That was not saved. ${describeRequestError(err)}`);
      return false;
    } finally {
      isRunning.current = false;
      setIsBusy(false);
    }
  };
  return { act, isBusy, problem };
}

/**
 * A choice that is saved as it is made. It shows what was chosen while that is
 * being saved, and what is stored when it was refused. Somebody going through
 * the choices with the arrow keys is faster than the server: the last one counts.
 */
export function useInstant<T extends string | number | boolean>(stored: T, save: (value: T) => Promise<boolean>) {
  const [pending, setPending] = useState<{ value: T } | null>(null);
  const latest = useRef(stored);
  const isSaving = useRef(false);
  const choose = async (value: T): Promise<void> => {
    latest.current = value;
    setPending({ value });
    if (isSaving.current) return;
    isSaving.current = true;
    let sent: T;
    let isTaken: boolean;
    do {
      sent = latest.current;
      isTaken = await save(sent);
    } while (isTaken && latest.current !== sent);
    isSaving.current = false;
    setPending(null);
  };
  return { value: pending === null ? stored : pending.value, choose: (value: T) => void choose(value) };
}
