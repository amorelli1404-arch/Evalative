"use client";

import type { FiguresDraft } from "../../../lib/onboarding";
import { TextField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";

interface LoanFieldsProps {
  draft: FiguresDraft;
  errors: Partial<Record<keyof FiguresDraft, string>>;
  onChange: (change: Partial<FiguresDraft>) => void;
  /** False for a property with a balance on the account, which can be changed there but not removed. */
  canBePaidOff?: boolean;
}

/** What is owed on the property, or that nothing is. */
export default function LoanFields({ draft, errors, onChange, canBePaidOff = true }: LoanFieldsProps) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>Mortgage</legend>
      {canBePaidOff && (
        <label className="inline-flex items-center gap-2.5 mb-4 cursor-pointer" style={{ ...TYPE.body, color: COLORS.ink }}>
          <input type="checkbox" checked={draft.isPaidOff} onChange={(event) => onChange({ isPaidOff: event.target.checked })} className="h-5 w-5 shrink-0" style={{ accentColor: COLORS.accent }} />
          There is no mortgage on the property
        </label>
      )}
      {!draft.isPaidOff && (
        <div className="grid sm:grid-cols-3 gap-x-6 gap-y-5">
          <TextField label="Mortgage balance ($)" value={draft.loanBalance} onChange={(loanBalance) => onChange({ loanBalance })} error={errors.loanBalance} inputMode="decimal" />
          <TextField label="Interest rate (%)" value={draft.rate} onChange={(rate) => onChange({ rate })} error={errors.rate} inputMode="decimal" />
          <TextField label="Years left" value={draft.yearsLeft} onChange={(yearsLeft) => onChange({ yearsLeft })} error={errors.yearsLeft} inputMode="numeric" />
        </div>
      )}
    </fieldset>
  );
}
