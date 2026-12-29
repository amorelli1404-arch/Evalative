"use client";

import { useState } from "react";
import type { AgencyApi, AgencyState } from "../../../../lib/api/agency";
import { useAgencyAccount } from "../../agency/AgencyAccountProvider";

export interface AgencyAction {
  /** Makes one change at a time. Answers the agency as it is after it, or null when it was not saved. */
  act: (action: (api: AgencyApi) => Promise<AgencyState>) => Promise<AgencyState | null>;
  isBusy: boolean;
  problem: string | null;
  setProblem: (problem: string | null) => void;
}

/** A change to the agency with the wait and what went wrong, for showing beside the button that made it. */
export function useAgencyAction(): AgencyAction {
  const { run } = useAgencyAccount();
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const act = async (action: (api: AgencyApi) => Promise<AgencyState>): Promise<AgencyState | null> => {
    if (isBusy) return null;
    setIsBusy(true);
    setProblem(null);
    let after: AgencyState | null = null as AgencyState | null;
    const wrong = await run(async (api) => {
      const state = await action(api);
      after = state;
      return state;
    });
    setProblem(wrong);
    setIsBusy(false);
    return wrong === null ? after : null;
  };
  return { act, isBusy, problem, setProblem };
}
