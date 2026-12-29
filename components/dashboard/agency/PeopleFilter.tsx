"use client";

/**
 * components/dashboard/agency/PeopleFilter.tsx
 *
 * The one control for whose work the lists show, and what stands in place of
 * a list it leaves empty. Not there for an agent who sees only their own
 * work, nor where nobody else works.
 */

import { SelectField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";
import { TextAction } from "../ui";
import { usePeopleChoice } from "./usePeopleChoice";

const FILTER_ID = "whose-work";

export default function PeopleFilter() {
  const { options, choice, choose } = usePeopleChoice();
  if (options.length === 0) return null;
  return <div id={FILTER_ID} className="no-print w-full sm:max-w-xs"><SelectField label="Whose work" value={choice} onChange={choose} options={options} /></div>;
}

/** Only for a list that has something as soon as everyone's work is shown. */
export function NothingChosen({ className = "" }: { className?: string }) {
  const { nothing, choose } = usePeopleChoice();
  if (nothing === null) return null;
  // This line goes with the choice, so the focus moves to the control that made it.
  const showEveryone = () => {
    choose("");
    window.requestAnimationFrame(() => document.querySelector<HTMLElement>(`#${FILTER_ID} select`)?.focus());
  };
  return (
    <p role="status" className={`flex flex-wrap items-center gap-x-4 ${className}`} style={{ ...TYPE.body, color: COLORS.ink }}>
      {nothing}
      <TextAction className="no-print min-h-[44px] text-[16px]" onClick={showEveryone}>Show everyone</TextAction>
    </p>
  );
}
