"use client";

/**
 * components/dashboard/decisions/DecisionEditsProvider.tsx
 *
 * What the reader typed into the renovation and the refinance decision: the
 * figures the shared assumptions do not hold. Kept above the views, so a
 * look at another view or a printed page does not empty the form, and under
 * the home they were typed for, so they never decide another's. They last as
 * long as the page is open; the shared figures are the ones kept in the
 * browser.
 */

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { RefinanceInputs, RenovateVsSellInputs } from "../../../lib/decisions";
import type { ProjectType } from "../../../lib/premiumTypes";
import { useOpenProperty } from "../workspace/useOpenProperty";

export interface DecisionEdits {
  projectType: ProjectType;
  renovation: Partial<RenovateVsSellInputs>;
  refinance: Partial<RefinanceInputs>;
}

const UNEDITED: DecisionEdits = { projectType: "kitchen_minor", renovation: {}, refinance: {} };
const SAMPLE_HOME = "sample";

type EditsByHome = Readonly<Record<string, DecisionEdits>>;
type ChangeEdits = (homeId: string, change: (current: DecisionEdits) => DecisionEdits) => void;

const DecisionEditsContext = createContext<{ byHome: EditsByHome; changeEdits: ChangeEdits } | null>(null);

export default function DecisionEditsProvider({ children }: { children: ReactNode }) {
  const [byHome, setByHome] = useState<EditsByHome>({});
  const changeEdits = useCallback<ChangeEdits>((homeId, change) => setByHome((current) => ({ ...current, [homeId]: change(current[homeId] ?? UNEDITED) })), []);
  const value = useMemo(() => ({ byHome, changeEdits }), [byHome, changeEdits]);
  return <DecisionEditsContext.Provider value={value}>{children}</DecisionEditsContext.Provider>;
}

export interface DecisionEditsState {
  edits: DecisionEdits;
  changeEdits: (change: (current: DecisionEdits) => DecisionEdits) => void;
  /** Every field back to its starting value. */
  resetEdits: () => void;
}

/** The edits of the home that is open. */
export function useDecisionEdits(): DecisionEditsState {
  const context = useContext(DecisionEditsContext);
  if (context === null) throw new Error("useDecisionEdits must be used inside DecisionEditsProvider");
  const homeId = useOpenProperty().id ?? SAMPLE_HOME;
  const { byHome, changeEdits } = context;
  return useMemo(
    () => ({
      edits: byHome[homeId] ?? UNEDITED,
      changeEdits: (change) => changeEdits(homeId, change),
      resetEdits: () => changeEdits(homeId, () => UNEDITED),
    }),
    [byHome, homeId, changeEdits],
  );
}
