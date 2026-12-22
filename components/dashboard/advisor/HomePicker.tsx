"use client";

/**
 * components/dashboard/advisor/HomePicker.tsx
 *
 * Which home the questions are about. Choosing one opens it in the whole
 * workspace, because the answers are worked out from the open home.
 */

import { primaryFirst } from "../../../lib/profile";
import { COLORS, TYPE } from "../theme";
import { INPUT_STYLE, TextAction } from "../ui";
import { useProfile } from "../workspace/ProfileProvider";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import { useOpenProperty } from "../workspace/useOpenProperty";

const SAMPLE = "sample";

export default function HomePicker({ onAddHome }: { onAddHome: () => void }) {
  const { records, openRecord, isLoading, isAccountUnavailable, accountStatus } = useWorkspace();
  const { profile } = useProfile();
  const { id } = useOpenProperty();
  const homes = primaryFirst(records, profile.primaryPropertyId);
  // A home can be open before the list it belongs to has loaded.
  const isListed = id === null || homes.some((home) => home.id === id);
  return (
    <div>
      <label className="block">
        <span className="block mb-1.5" style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>About this home</span>
        <select value={id ?? SAMPLE} onChange={(event) => openRecord(event.target.value === SAMPLE ? null : event.target.value)} className="ws-input w-full h-11 border px-3" style={{ ...INPUT_STYLE, ...TYPE.body }}>
          {homes.map((home) => <option key={home.id} value={home.id}>{[home.title, home.locality].filter(Boolean).join(", ")}</option>)}
          {!isListed && <option value={id ?? SAMPLE}>The connected home</option>}
          <option value={SAMPLE}>Sample property (not yours)</option>
        </select>
      </label>
      {isAccountUnavailable && (
        <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          {accountStatus === "notSwitchedOn" ? "Homes saved to an account are not available yet." : "The homes in your account could not be loaded."} The ones kept in this browser are listed.
        </p>
      )}
      {homes.length === 0 && !isLoading && id === null && (
        <p className="mt-2" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
          You have not added a home yet, so answers describe the sample property. <TextAction onClick={onAddHome}>Add your home</TextAction>
        </p>
      )}
    </div>
  );
}
