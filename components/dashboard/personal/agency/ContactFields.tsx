"use client";

/**
 * components/dashboard/personal/agency/ContactFields.tsx
 *
 * A form of contact details that is saved with a button, for the agency and
 * for one person in it. The checks are the reports' own
 * (lib/reportPersonalisation.ts), so what is saved here always prints.
 */

import { useState, type ReactNode } from "react";
import { BRANDING_LABELS, BRANDING_MAX_LENGTH, normaliseBranding, type BrandingField } from "../../../../lib/reportPersonalisation";
import { COLORS, TYPE } from "../../theme";
import { PrimaryButton } from "../../ui";
import { TextField } from "../fields";

const INPUT: Record<BrandingField, { autoComplete?: string; inputMode?: "tel" | "email" | "url" }> = {
  agency_name: { autoComplete: "organization" },
  contact_name: { autoComplete: "name" },
  phone: { autoComplete: "tel", inputMode: "tel" },
  email: { autoComplete: "email", inputMode: "email" },
  website: { autoComplete: "url", inputMode: "url" },
  license_number: {},
};

export type ContactValues<F extends BrandingField> = Record<F, string | null>;

interface ContactFieldsProps<F extends BrandingField> {
  fields: readonly F[];
  labels?: Partial<Record<BrandingField, string>>;
  initial: Partial<Record<BrandingField, string | null>>;
  required?: F;
  submitLabel: string;
  isBusy: boolean;
  problem: string | null;
  onSave: (values: ContactValues<F>) => void;
  /** More to set in the same form, above its button. */
  children?: ReactNode;
}

export default function ContactFields<F extends BrandingField>({ fields, labels = {}, initial, required, submitLabel, isBusy, problem, onSave, children }: ContactFieldsProps<F>) {
  const [draft, setDraft] = useState<Partial<Record<BrandingField, string>>>(() => Object.fromEntries(fields.map((field) => [field, initial[field] ?? ""])));
  const [hasTried, setHasTried] = useState(false);
  const { branding, errors } = normaliseBranding(draft);
  const isMissing = required !== undefined && !branding?.[required];
  const errorOf = (field: F): string | undefined => (hasTried ? errors[field] ?? (field === required && isMissing ? `Enter the ${(labels[field] ?? BRANDING_LABELS[field]).toLowerCase()}.` : undefined) : undefined);

  const submit = () => {
    setHasTried(true);
    if (isMissing || Object.keys(errors).length > 0) return;
    onSave(Object.fromEntries(fields.map((field) => [field, branding?.[field] ?? null])) as ContactValues<F>);
  };

  return (
    <form noValidate className="flex flex-col gap-5" onSubmit={(event) => { event.preventDefault(); if (!isBusy) submit(); }}>
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5">
        {fields.map((field) => (
          <TextField
            key={field}
            {...INPUT[field]}
            label={labels[field] ?? BRANDING_LABELS[field]}
            error={errorOf(field)}
            isErrorAlert
            value={draft[field] ?? ""}
            maxLength={BRANDING_MAX_LENGTH}
            onChange={(value) => setDraft((current) => ({ ...current, [field]: value }))}
          />
        ))}
      </div>
      {children}
      {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
      <div><PrimaryButton type="submit" isBusy={isBusy}>{isBusy ? "Saving…" : submitLabel}</PrimaryButton></div>
    </form>
  );
}
