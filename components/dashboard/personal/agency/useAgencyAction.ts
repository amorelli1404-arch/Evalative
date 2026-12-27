"use client";

import { useState } from "react";
import type { AgencyApi, AgencyState } from "../../../../lib/api/agency";
import { useAgencyAccount } from "../../agency/AgencyAccountProvider";

export interface AgencyAction {
  /** Makes one change at a time. True when it was saved. */
  act: (action: (api: AgencyApi) => Promise<AgencyState>) => Promise<boolean>;
  isBusy: boolean;
  problem: string | null;
  setProblem: (problem: string | null) => void;
}

/** A change to the agency with the wait and what went wrong, for showing beside the button that made it. */
export function useAgencyAction(): AgencyAction {
  const { run } = useAgencyAccount();
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const act = async (action: (api: AgencyApi) => Promise<AgencyState>): Promise<boolean> => {
    if (isBusy) return false;
    setIsBusy(true);
    setProblem(null);
    const wrong = await run(action);
    setProblem(wrong);
    setIsBusy(false);
    return wrong === null;
  };
  return { act, isBusy, problem, setProblem };
}
