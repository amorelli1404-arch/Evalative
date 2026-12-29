"use client";

import { useEffect, useState } from "react";
import { ErrorState, LoadingState } from "../states";

const ACCOUNT_WAIT_MS = 8000;

/** The records open once sign-in says whose they are. When it never does, the page says so rather than wait for good. `what` is "listings" or "valuations"; `isKeptHere` is false for what is never kept in this browser. */
export default function WaitingForAccount({ what, isKeptHere = true }: { what: string; isKeptHere?: boolean }) {
  const [isLate, setIsLate] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setIsLate(true), ACCOUNT_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, []);
  if (!isLate) return <LoadingState label={`Loading your ${what}`} />;
  return (
    <ErrorState message={`Your ${what} could not be opened.`} onRetry={() => window.location.reload()}>
      Sign-in did not answer, so this page cannot tell whose {what} to show.{isKeptHere && " They are still kept in this browser."} Check your connection, or an ad blocker, and try again.
    </ErrorState>
  );
}
