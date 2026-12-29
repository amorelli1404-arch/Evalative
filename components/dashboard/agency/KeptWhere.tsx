"use client";

import type { ReactNode } from "react";
import type { WorkScope } from "../../../lib/agency/workScope";
import { useIsShared } from "./AgencyAccountProvider";
import { useWorkScope } from "./useWorkScope";

interface KeptWhereProps {
  /** For somebody who works in an agency. */
  shared: ReactNode;
  /** For everybody else: it is kept in this browser. */
  here: ReactNode;
  /** For an agency that keeps work apart, by what the reader sees there. Left out where `shared` is true there too. */
  apart?: (scope: WorkScope) => ReactNode;
}

/** Says where something is kept, and who sees it. */
export default function KeptWhere({ shared, here, apart }: KeptWhereProps) {
  const scope = useWorkScope();
  if (!useIsShared()) return <>{here}</>;
  return <>{scope !== null && apart ? apart(scope) : shared}</>;
}
