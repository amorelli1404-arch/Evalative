"use client";

/**
 * components/dashboard/personal/ExportPart.tsx
 *
 * Everything that is saved, as one file to keep. In an agency it is for an
 * owner, because it holds the work of everybody there. A sample does not
 * offer it: what is on the account cannot be read from there.
 */

import { useAccountService } from "../../../lib/api/accountService";
import { isApiConfigured } from "../../../lib/api/config";
import { useAgencyAccount } from "../agency/AgencyAccountProvider";
import { useWorkScope } from "../agency/useWorkScope";
import { SecondaryButton } from "../cards";
import { COLORS, TYPE } from "../theme";
import Part from "./Part";
import { useDataExport } from "./useDataExport";

const BODY = { ...TYPE.body, color: COLORS.inkMuted } as const;
const TITLE = "Download your data";

export default function ExportPart({ saved, onStatus }: { saved: string | null; onStatus: (text: string | null) => void }) {
  const { state } = useAgencyAccount();
  const { isOn } = useAccountService();
  const scope = useWorkScope();
  const { download, isBusy, problem } = useDataExport();
  if (isApiConfigured() && !isOn) return null;
  if (state?.agency && state.role !== "owner") {
    return <Part title={TITLE}><p style={BODY}>An owner of the agency can download all of its data. To download one list, use Download CSV on its page: Clients, Leads, Pipeline, Valuations or Opportunities.{scope === "own" && " Each file holds your own work."}{scope === "team" && " Each file holds your own work and your team's."}</p></Part>;
  }
  const save = async () => {
    onStatus(null);
    const name = await download();
    if (name !== null) onStatus(`Your download is ready: ${name}.`);
  };
  return (
    <Part title={TITLE} saved={saved}>
      <p style={BODY}>You get a spreadsheet file each for clients, listings, valuations, opportunities, market records, tasks and properties, and one file with the full records.{state?.agency && <> Because you are an owner, it also has every lead, and the deals, splits and costs from Agent profit.</>}</p>
      <p style={BODY}>It holds {state?.agency ? <>your clients&apos; and leads&apos;</> : <>your clients&apos;</>} contact details, and your clients&apos; finances, so keep it somewhere safe. Photos, updates, removed records and decisions older than a property&apos;s newest 100 are not in it.{state?.agency && <> Your colleagues&apos; own alerts and report contact details are not in it either.</>}</p>
      <div><SecondaryButton size="md" isBusy={isBusy} onClick={() => void save()}>{isBusy ? "Preparing your download…" : "Download everything"}</SecondaryButton></div>
      {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
    </Part>
  );
}
