"use client";

/**
 * components/dashboard/personal/leads/MemberForm.tsx
 *
 * When one person is away and which ZIP codes are theirs. A person sets their
 * own; an owner sets anybody's. A lead they already have stays with them.
 */

import { useId, useState, type FormEvent } from "react";
import { updateLeadMember, type LeadMember, type LeadSettings } from "../../../../lib/api/leads";
import { COLORS, TYPE } from "../../theme";
import { INPUT_STYLE } from "../../ui";
import { Area, LABEL, SaveRow } from "./controls";
import { MAX_ZIPS, readZips, todayIn } from "./leadSettingsText";
import { useLeadAction } from "./useLeadAction";

/** A ZIP code and what separates it from the next. */
const ZIP_TEXT_LENGTH = 7;
const zipHint = (isOwn: boolean): string => `The areas ${isOwn ? "you work" : "this person works"} in, with spaces or commas between them. Used when leads go by area.`;

interface MemberFormProps {
  member: LeadMember;
  settings: LeadSettings;
  /** The reader is setting their own. */
  isOwn?: boolean;
  onStatus: (text: string | null) => void;
}

/** A day that has passed says nothing any more. */
export const awayUntil = (member: LeadMember, timeZone: string): string => (member.away_until !== null && member.away_until >= todayIn(timeZone) ? member.away_until : "");

export default function MemberForm({ member, settings, isOwn = false, onStatus }: MemberFormProps) {
  const id = useId();
  const { act, isBusy, problem } = useLeadAction();
  const [away, setAway] = useState(() => awayUntil(member, settings.time_zone));
  const [zipText, setZipText] = useState(() => member.lead_zips.join(", "));
  const [errors, setErrors] = useState<{ away?: string; zips?: string }>({});
  const [isSaved, setIsSaved] = useState(false);
  const today = todayIn(settings.time_zone);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const read = readZips(zipText);
    const awayProblem = away !== "" && away < today ? "Choose today or a later day." : undefined;
    setErrors({ away: awayProblem, zips: "problem" in read ? read.problem : undefined });
    if (awayProblem !== undefined || "problem" in read) return;
    if (!(await act((getToken, agencyId) => updateLeadMember(getToken, agencyId, member.id, { away_until: away || null, lead_zips: read.zips })))) return;
    setZipText(read.zips.join(", "));
    setIsSaved(true);
    onStatus("Lead settings saved.");
  };

  return (
    <form noValidate className="flex flex-col gap-5" onSubmit={(event) => void submit(event)}>
      <div className="max-w-xs">
        <label htmlFor={`${id}-away`} className="block mb-1.5" style={LABEL}>Away until</label>
        <input
          id={`${id}-away`}
          type="date"
          min={today}
          value={away}
          aria-invalid={errors.away ? true : undefined}
          aria-describedby={`${id}-away-hint${errors.away ? ` ${id}-away-error` : ""}`}
          onChange={(event) => { setAway(event.target.value); setIsSaved(false); }}
          className="ws-input w-full px-3 h-11 border"
          style={{ ...INPUT_STYLE, ...TYPE.body, colorScheme: "dark", borderColor: errors.away ? COLORS.clay : INPUT_STYLE.borderColor }}
        />
        <p id={`${id}-away-hint`} className="mt-1.5" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>No new leads through that day. Leave it blank when not away.</p>
        {errors.away && <p id={`${id}-away-error`} role="alert" className="mt-1" style={{ ...TYPE.caption, color: COLORS.clay }}>{errors.away}</p>}
      </div>
      <Area label="ZIP codes" hint={zipHint(isOwn)} error={errors.zips} value={zipText} rows={2} maxLength={MAX_ZIPS * ZIP_TEXT_LENGTH * 2} onChange={(value) => { setZipText(value); setIsSaved(false); }} />
      <SaveRow label="Save" isBusy={isBusy} isSaved={isSaved} problem={problem} />
    </form>
  );
}
