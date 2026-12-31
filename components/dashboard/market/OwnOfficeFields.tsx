"use client";

/** components/dashboard/market/OwnOfficeFields.tsx: which offices in the files are the agency's own, so its share can be told from the others'. */

import { useState } from "react";
import { officeKey } from "../../../lib/marketOffices";
import { withOwnOffices } from "../../../lib/opportunitySettings";
import { useAgency } from "../agency/AgencyProvider";
import { useWorkScope } from "../agency/useWorkScope";
import { TextField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";
import { useShowMore } from "../ui";
import type { OwnOffices } from "./useOwnOffices";

const MIN_TO_SEARCH = 12;

export default function OwnOfficeFields({ offices, own }: Pick<OwnOffices, "offices" | "own">) {
  const { updateOpportunitySettings } = useAgency();
  const [search, setSearch] = useState("");
  const [hasFailed, setHasFailed] = useState(false);
  const found = offices.filter((office) => office.toLowerCase().includes(search.trim().toLowerCase()));
  const { shown, more } = useShowMore(found);
  const isOwn = (office: string): boolean => own.some((name) => officeKey(name) === officeKey(office));
  // It counts for the whole agency, so where work is kept apart an agent reads it and does not change it.
  if (useWorkScope() === "own") return <p style={{ ...TYPE.body, color: COLORS.ink }}>{own.length === 0 ? "Your agency has not chosen its office yet." : `Counted as yours: ${own.join(", ")}.`} An owner or a manager can change this.</p>;
  const toggle = (office: string) => setHasFailed(!updateOpportunitySettings((list) => withOwnOffices(list, isOwn(office) ? own.filter((name) => officeKey(name) !== officeKey(office)) : [...own, office])));
  return (
    <div className="flex flex-col gap-3">
      <p style={{ ...TYPE.body, color: COLORS.ink }}>Tick every office in your files that is yours. With none ticked, the one with your agency&apos;s name counts.</p>
      {offices.length >= MIN_TO_SEARCH && <div className="max-w-sm"><TextField label="Find an office" value={search} onChange={setSearch} /></div>}
      {hasFailed && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>This browser refused to keep the change, so nothing was saved.</p>}
      <fieldset>
        <legend className="sr-only">Your offices</legend>
        <div className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((office) => (
            <label key={office} className="flex min-h-[44px] items-center gap-3" style={{ ...TYPE.body, color: COLORS.ink }}>
              <input type="checkbox" checked={isOwn(office)} onChange={() => toggle(office)} className="shrink-0" style={{ width: 20, height: 20, accentColor: COLORS.accent }} />
              <span className="min-w-0 break-words">{office}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {more}
    </div>
  );
}
