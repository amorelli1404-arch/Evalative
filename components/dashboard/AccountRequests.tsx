"use client";

/**
 * components/dashboard/AccountRequests.tsx
 *
 * One store of API answers per signed-in account, for the whole dashboard
 * page. The bar above the workspace is inside it too, so its unread count
 * and the updates list stay the same data. When someone else signs in while
 * the page stays open, everything inside starts again from nothing: no
 * answer read for one account is left for the next.
 *
 * The samples (SampleDashboard.tsx) pass `isSample`: they run on a sample home or typed-in
 * figures, so they ask the account service for nothing and never offer what
 * needs it (lib/api/accountService.ts).
 */

import { useUser } from "@clerk/nextjs";
import { useState, type ReactNode } from "react";
import { SWRConfig } from "swr";
import { nextAccountTurn, type AccountTurn } from "../../lib/accountTurn";
import { AccountServiceContext } from "../../lib/api/accountService";

const OWN_STORE = { provider: () => new Map() };

export default function AccountRequests({ isSample = false, children }: { isSample?: boolean; children: ReactNode }) {
  const { isLoaded, user } = useUser();
  const [seen, setSeen] = useState<AccountTurn>({ accountId: undefined, turn: 0 });
  const next = nextAccountTurn(seen, isLoaded ? user?.id ?? null : undefined);
  // Set while rendering, so the page never shows one account's answers to another, not even for a frame.
  if (next !== seen) setSeen(next);
  return (
    <AccountServiceContext.Provider value={!isSample}>
      <SWRConfig key={next.turn} value={OWN_STORE}>{children}</SWRConfig>
    </AccountServiceContext.Provider>
  );
}
