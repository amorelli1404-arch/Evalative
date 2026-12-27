"use client";

/**
 * components/dashboard/personal/AgencyDetails.tsx
 *
 * The agency details printed on reports, as fields in the settings. The same
 * record as in the report's own settings (useReportPersonalisation.ts), so a
 * change in one shows in the other. What is wrong with a field is said once
 * it is left, not while it is being typed.
 */

import { useState, type ComponentProps } from "react";
import { BRANDING_FIELDS, BRANDING_LABELS, BRANDING_MAX_LENGTH, type BrandingField } from "../../../lib/reportPersonalisation";
import { COLORS, TYPE } from "../theme";
import { useReportPersonalisation } from "../useReportPersonalisation";
import { TextField } from "./fields";

const LABELS: Record<BrandingField, string> = { ...BRANDING_LABELS, agency_name: "Agency", contact_name: "Agent name on reports" };

const INPUT: Record<BrandingField, Pick<ComponentProps<typeof TextField>, "autoComplete" | "inputMode">> = {
  agency_name: { autoComplete: "organization" },
  contact_name: { autoComplete: "name" },
  phone: { autoComplete: "tel", inputMode: "tel" },
  email: { autoComplete: "email", inputMode: "email" },
  website: { autoComplete: "url", inputMode: "url" },
  license_number: {},
};

export default function AgencyDetails({ onStatus }: { onStatus: (message: string | null) => void }) {
  const { draft, setField, result, isKept } = useReportPersonalisation(null);
  /** The field with changes since it was entered. */
  const [typing, setTyping] = useState<BrandingField | null>(null);

  const change = (field: BrandingField) => (value: string) => {
    setTyping(field);
    setField(field, value);
  };
  const leave = (field: BrandingField) => () => {
    if (typing !== field) return;
    setTyping(null);
    onStatus(isKept && !result.errors[field] ? "Agency details saved." : null);
  };

  return (
    <>
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5">
        {BRANDING_FIELDS.map((field) => {
          const error = typing === field ? undefined : result.errors[field];
          return (
            <TextField
              key={field}
              {...INPUT[field]}
              label={LABELS[field]}
              error={error && `${error} It is left off the reports.`}
              isErrorAlert
              value={draft[field]}
              maxLength={BRANDING_MAX_LENGTH}
              onChange={change(field)}
              onBlur={leave(field)}
            />
          );
        })}
      </div>
      {!isKept && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>This browser refused to keep the change. It applies until you leave the page. Allow storage for this site and type it again.</p>}
    </>
  );
}
