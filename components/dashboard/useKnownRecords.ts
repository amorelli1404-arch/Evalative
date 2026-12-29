"use client";

/**
 * components/dashboard/useKnownRecords.ts
 *
 * The workspace's homes without the figures nobody entered, for every place
 * that shows, sorts or filters by them: a starting price is not "the price
 * you entered".
 */

import { useMemo } from "react";
import { withEnteredFiguresOnly } from "../../lib/dashboardHome";
import type { PropertyRecord } from "../../lib/propertyRecords";
import { useLocalPortfolio } from "./useLocalPortfolio";
import { useWorkspace } from "./workspace/WorkspaceProvider";

export function useKnownRecords(): PropertyRecord[] {
  const { records } = useWorkspace();
  const { properties } = useLocalPortfolio();
  return useMemo(() => {
    const entered = new Map(properties.map(({ id, assumptions }) => [id, assumptions]));
    return records.map((record) => withEnteredFiguresOnly(record, entered.get(record.id)));
  }, [records, properties]);
}
