"use client";

/**
 * components/dashboard/addhome/HomeNumbers.tsx
 *
 * "Now add your figures", for a property looked up by its address: what the
 * agent knows from the client, with the value and rent already filled in. The rules
 * are in lib/homeNumbers.ts. What this browser keeps is saved first, so a
 * failed request to the account can simply be sent again.
 */

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import KeptWhere from "../agency/KeptWhere";
import { useAccountService } from "../../../lib/api/accountService";
import { describeRequestError, updateMortgageInfo, type Property } from "../../../lib/api/client";
import { checkNumbers, numbersDraft, type KnownNumbers } from "../../../lib/homeNumbers";
import type { FiguresDraft } from "../../../lib/onboarding";
import { useAssumptions } from "../AssumptionsContext";
import { SecondaryButton } from "../cards";
import { TextField } from "../personal/fields";
import { FIX_FIELDS } from "../personal/stepParts";
import { LoadingState } from "../states";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton } from "../ui";
import { usePropertyFacts } from "../usePropertyFacts";
import { useValuationEvidence } from "../useValuationEvidence";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import LoanFields from "./LoanFields";

const NOT_KEPT = "This browser is blocking storage, so the purchase price was not kept. Allow storage for this site and save again.";

interface HomeNumbersProps {
  property: Property;
  submitLabel?: string;
  onSaved?: () => void;
  /** The page has a main button of its own. */
  isQuiet?: boolean;
  /** Other ways on, beside the button. */
  children?: ReactNode;
}

export default function HomeNumbers({ property, submitLabel = "Save your figures", onSaved, isQuiet = false, children }: HomeNumbersProps) {
  const { getToken } = useAccountService();
  const { assumptions, applyAssumptions, connectedProperty } = useAssumptions();
  const evidence = useValuationEvidence();
  const { refresh, setSaveProblem } = useWorkspace();
  const facts = usePropertyFacts(property.id);
  const formRef = useRef<HTMLFormElement>(null);
  // Only what was typed is held: the rent can arrive after the form does, and must not wipe an answer.
  const [typed, setTyped] = useState<Partial<FiguresDraft>>({});
  const [hasTried, setHasTried] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; isProblem: boolean } | null>(null);
  // The reader can move on while the account is still answering.
  const isShown = useRef(true);
  useEffect(() => {
    isShown.current = true;
    return () => { isShown.current = false; };
  }, []);

  if (!facts.isLoaded) return <LoadingState label="Loading your figures" lines={2} />;

  const known: KnownNumbers = {
    isEstimate: evidence.isPriceFromValuation,
    value: evidence.isStartingPrice ? null : assumptions.homeValue,
    rent: evidence.isStartingRent ? null : assumptions.monthlyRent,
    purchasePrice: facts.facts.purchasePrice,
    owed: property.estimated_mortgage_balance,
    ratePercent: property.estimated_mortgage_rate,
    assumptions,
  };
  const buttonLabel = isSaving ? "Saving" : submitLabel;
  const draft: FiguresDraft = { ...numbersDraft(known), ...typed };
  const checked = checkNumbers(known, draft, new Date().getFullYear());
  const errors = hasTried ? checked.errors : {};
  const change = (next: Partial<FiguresDraft>) => {
    setTyped((current) => ({ ...current, ...next }));
    setMessage(null);
  };

  const store = async (): Promise<string | null> => {
    const { figures, account, isPurchasePriceChanged, purchasePrice } = checked;
    if (Object.keys(figures).length > 0) applyAssumptions({ ...assumptions, ...figures });
    const isKept = !isPurchasePriceChanged || facts.save({ ...facts.facts, purchasePrice });
    if (account) {
      try {
        await updateMortgageInfo(getToken, property.id, { estimated_mortgage_balance: account.balance, estimated_mortgage_rate: account.ratePercent });
      } catch (error) {
        return `The mortgage was not saved. ${describeRequestError(error)}`;
      }
      connectedProperty.retryLoad();
      await refresh();
    }
    return isKept ? null : NOT_KEPT;
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (isSaving) return;
    setHasTried(true);
    if (Object.keys(checked.errors).length > 0) {
      setMessage({ text: FIX_FIELDS, isProblem: true });
      window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setMessage(null);
    setIsSaving(true);
    const problem = await store();
    if (!isShown.current) {
      if (problem !== null) setSaveProblem(`${property.address_line1}: ${problem}`);
      return;
    }
    setIsSaving(false);
    // An emptied value or rent goes back to what was found.
    setTyped(({ value, rent, ...rest }) => ({ ...rest, ...(value?.trim() && { value }), ...(rent?.trim() && { rent }) }));
    setMessage(problem === null ? { text: "Your figures are saved.", isProblem: false } : { text: problem, isProblem: true });
    if (problem === null) onSaved?.();
  };

  return (
    <form ref={formRef} onSubmit={save} noValidate aria-label="Your figures" className="flex flex-col gap-6">
      <p className="max-w-2xl" style={{ ...TYPE.body, color: COLORS.inkMuted }}>The value and rent are filled in from the lookup. Add what you know from your client. All of it is optional, and you can change it later under All properties.</p>
      <div className="grid sm:grid-cols-3 gap-x-6 gap-y-5">
        <TextField label="Value ($)" value={draft.value} onChange={(value) => change({ value })} error={errors.value} inputMode="decimal" hint={evidence.isPriceFromValuation ? "The estimate. Change it if you know better." : "Your own figure."} />
        <TextField label="Monthly rent ($)" value={draft.rent} onChange={(rent) => change({ rent })} error={errors.rent} inputMode="decimal" hint="Current rent, or the market rent you expect." />
        <TextField label="Purchase price paid ($)" value={draft.purchasePrice} onChange={(purchasePrice) => change({ purchasePrice })} error={errors.purchasePrice} inputMode="decimal" />
      </div>
      <LoanFields draft={draft} errors={errors} onChange={change} canBePaidOff={property.estimated_mortgage_balance === null} />
      <p style={{ ...TYPE.source, color: COLORS.inkMuted }}><KeptWhere shared="These figures are saved for your whole team." apart={() => "These figures are saved with your agency, for everybody who can open this property."} here="The balance and rate are saved to your account. The rest is kept in this browser." /></p>
      <p role={message?.isProblem ? "alert" : "status"} className={message ? "" : "sr-only"} style={{ ...TYPE.caption, color: message?.isProblem ? COLORS.clay : COLORS.moss }}>{message?.text}</p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
        {isQuiet ? <SecondaryButton type="submit" size="md" isBusy={isSaving}>{buttonLabel}</SecondaryButton> : <PrimaryButton type="submit" isBusy={isSaving}>{buttonLabel}</PrimaryButton>}
        {children}
      </div>
    </form>
  );
}
