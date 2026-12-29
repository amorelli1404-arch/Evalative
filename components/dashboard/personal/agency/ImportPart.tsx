"use client";

/**
 * components/dashboard/personal/agency/ImportPart.tsx
 *
 * Brings what somebody saved in this browser into the agency. It happens
 * when they ask, because their colleagues see it from then on, and the
 * browser's copy goes only by a second choice, once all of it has arrived.
 */

import { describeWork } from "../../../../lib/agency/browserImport";
import type { BrowserWorkState } from "../../agency/useBrowserWork";
import { SecondaryButton } from "../../cards";
import { COLORS, TYPE } from "../../theme";
import { PrimaryButton } from "../../ui";
import Part from "../Part";
import ConfirmStep from "./ConfirmStep";

const BODY = { ...TYPE.body, color: COLORS.inkMuted } as const;

/** Properties and tasks carry no name of who wrote them, so the person says which are theirs. */
function ChooseOwn({ work }: { work: BrowserWorkState }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1" style={{ ...TYPE.body, color: COLORS.ink }}>Another account has used this browser too. Tick the properties and tasks that are yours.</legend>
      {work.unsure.map(({ id, kind, label }) => (
        <label key={`${kind}-${id}`} className="flex items-center gap-3 min-h-[44px] min-w-0" style={BODY}>
          <input type="checkbox" checked={work.chosenIds.has(id)} disabled={work.isBusy} onChange={(event) => work.choose(id, event.target.checked)} className="h-5 w-5 shrink-0" style={{ accentColor: COLORS.accent }} />
          <span className="min-w-0 break-words"><span style={{ color: COLORS.ink }}>{label}</span> · {kind === "task" ? "Task" : "Property"}</span>
        </label>
      ))}
    </fieldset>
  );
}

function RemoveCopy({ work, agencyName, onStatus }: { work: BrowserWorkState; agencyName: string; onStatus: (text: string) => void }) {
  return (
    <>
      <p style={BODY}>{work.apart > 0 ? "Everything else" : "Everything"} you saved in this browser is in {agencyName}. The old copy is still here, and is not used while you work in the agency.</p>
      <ConfirmStep
        trigger={(ask) => <SecondaryButton size="md" onClick={ask}>Remove the copy from this browser</SecondaryButton>}
        question="Remove the copy from this browser?"
        confirm="Remove the copy"
        cancel="Keep it"
        onConfirm={() => { if (work.removeCopy()) onStatus("The copy was removed from this browser."); }}
      >
        The copy on this computer is deleted for good. So is anything you removed here in the last 30 days, which is not in {agencyName}. What is in {agencyName} stays. If you leave the agency later, you start with an empty workspace here.
      </ConfirmStep>
    </>
  );
}

export default function ImportPart({ work, agencyName, isPrivate, saved, onStatus }: { work: BrowserWorkState; agencyName: string; /** Agents see only their own clients and work. */ isPrivate: boolean; saved: string | null; onStatus: (text: string) => void }) {
  const { waiting, homesWaiting, apart, unsure, hasCopy, isBusy, problem, bringIn } = work;
  const isWaiting = waiting.length > 0 || homesWaiting > 0;
  if (!isWaiting && !hasCopy && apart === 0 && unsure.length === 0 && problem === null) return null;
  const homes = homesWaiting === 0 ? "" : `${homesWaiting} ${homesWaiting === 1 ? "property" : "properties"} looked up on your account`;
  const what = [waiting.length > 0 ? `${describeWork(waiting)} from this browser` : "", homes].filter(Boolean).join(", and ");
  return (
    <Part title="Your earlier work" saved={saved}>
      {unsure.length > 0 && <ChooseOwn work={work} />}
      {isWaiting && (
        <>
          <p style={BODY}>You have {what}. Bring them into {agencyName}{isPrivate ? ", where you look after them" : " so your colleagues can work on them too"}. The copy in this browser stays until you remove it. Photos are not moved.</p>
          <div><PrimaryButton isBusy={isBusy} onClick={async () => { if (await bringIn()) onStatus(`Your work is in ${agencyName}.`); }}>{isBusy ? "Bringing it in…" : `Bring my work into ${agencyName}`}</PrimaryButton></div>
        </>
      )}
      {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
      {apart > 0 && <p style={BODY}>{agencyName} already has its own version of {apart === 1 ? "1 record" : `${apart.toLocaleString("en-US")} records`} you also kept here, such as figures or notes for the same property. The agency&apos;s version is used, and yours stays in this browser.</p>}
      {!isWaiting && hasCopy && <RemoveCopy work={work} agencyName={agencyName} onStatus={onStatus} />}
    </Part>
  );
}
