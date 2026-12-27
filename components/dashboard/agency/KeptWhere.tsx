"use client";

import type { ReactNode } from "react";
import { useIsShared } from "./AgencyAccountProvider";

/** Says where something is kept: with the agency for somebody who works in one, in this browser for everybody else. */
export default function KeptWhere({ shared, here }: { shared: ReactNode; here: ReactNode }) {
  return <>{useIsShared() ? shared : here}</>;
}
