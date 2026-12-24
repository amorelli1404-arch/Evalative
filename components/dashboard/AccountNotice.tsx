"use client";

/**
 * components/dashboard/AccountNotice.tsx
 *
 * Why the properties saved to the account are missing, or old, wherever a
 * page lists them. The wording and the difference between "not switched on"
 * and "failed" come from lib/accountAccess.ts; only a failure offers another
 * try.
 */

import { useState } from "react";
import { Notice, SecondaryButton } from "./cards";
import { ErrorState } from "./states";
import { COLORS, TYPE } from "./theme";
import { TextAction } from "./ui";
import { useWorkspace } from "./workspace/WorkspaceProvider";

/** Asks again and says so while it does, so a press that fails again was still seen to work. */
export function RetryButton({ onRetry }: { onRetry: () => Promise<unknown> }) {
  const [isTrying, setIsTrying] = useState(false);
  const retry = async () => {
    setIsTrying(true);
    // The request's own error value reports another failure.
    await onRetry().catch(() => undefined);
    setIsTrying(false);
  };
  return <SecondaryButton onClick={() => { void retry(); }} isBusy={isTrying}>{isTrying ? "Trying again…" : "Try again"}</SecondaryButton>;
}

export default function AccountNotice({ onExploreSample }: { onExploreSample: () => void }) {
  const { accountStatus, accountMessage, refresh } = useWorkspace();
  if (accountMessage === null) return null;
  const { title, detail, canRetry } = accountMessage;
  const retry = canRetry && <RetryButton onRetry={refresh} />;
  const sample = <SecondaryButton onClick={onExploreSample}>Open the sample analysis</SecondaryButton>;

  // Nothing went wrong, so it is a line and not a box.
  if (accountStatus === "notSwitchedOn") {
    return (
      <p role="status" className="flex flex-wrap items-center gap-x-5 gap-y-1 px-1" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
        <span>{title}. {detail}</span>
        <TextAction onClick={onExploreSample}>Open the sample analysis</TextAction>
      </p>
    );
  }
  if (accountStatus === "outdated" || accountStatus === "partial") return <Notice role="status" tone="warning" title={title} actions={retry}>{detail}</Notice>;
  return <ErrorState message={`${title}.`} actions={<>{retry}{sample}</>}>{detail}</ErrorState>;
}
