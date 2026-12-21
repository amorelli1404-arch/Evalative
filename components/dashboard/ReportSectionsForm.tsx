"use client";

/**
 * components/dashboard/ReportSectionsForm.tsx
 *
 * Which parts of the property report to print, an optional note on each,
 * and whether the kitchen plan goes at the end. Rules live in
 * lib/reportLayout.ts.
 */

import { useId, useState } from "react";
import { REPORT_SECTION_ORDER, REPORT_SECTION_TITLES, type ReportSectionId } from "../../lib/reportDocument";
import type { ReportKitchen } from "../../lib/reportKitchen";
import { SECTION_NOTE_MAX_LENGTH, isLockedSection, sectionNote } from "../../lib/reportLayout";
import { COLORS, FONT_FAMILY, TYPE } from "./theme";
import { INPUT_STYLE, SourceNote, TextAction } from "./ui";
import type { ReportLayoutState } from "./useReportLayout";

const TEXT = { fontFamily: FONT_FAMILY.body, color: COLORS.ink } as const;
const QUIET = { ...TYPE.caption, color: COLORS.inkMuted } as const;

function SectionRow({ id, number, state }: { id: ReportSectionId; number: number; state: ReportLayoutState }) {
  const { layout, setHidden, setNote } = state;
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const noteId = useId();
  const reasonId = useId();
  const title = REPORT_SECTION_TITLES[id];
  const isLocked = isLockedSection(id);
  const isHidden = layout.hidden.includes(id);
  const hasNote = sectionNote(layout, id) !== null;

  return (
    <li className="py-2" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <div className="flex items-start justify-between gap-4">
        <label className="flex items-start gap-2.5 text-sm leading-snug py-1" style={TEXT}>
          <input type="checkbox" className="mt-0.5 shrink-0" checked={!isHidden} disabled={isLocked} aria-describedby={isLocked ? reasonId : undefined} onChange={(event) => setHidden(id, !event.target.checked)} />
          <span>
            <span className="tabular-nums" style={{ color: COLORS.inkFaint }}>{number}.</span> {title}
            {isLocked && <span id={reasonId} style={QUIET}> · always printed</span>}
          </span>
        </label>
        <button type="button" aria-expanded={isNoteOpen} aria-controls={noteId} onClick={() => setIsNoteOpen((open) => !open)} className="ws-link shrink-0 text-xs py-1.5" style={TEXT}>
          {isNoteOpen ? "Close note" : hasNote ? "Edit note" : "Add a note"}
          <span className="sr-only"> on {title}</span>
        </button>
      </div>
      <div id={noteId} hidden={!isNoteOpen} className="pt-1 pb-2">
        <textarea
          aria-label={`Your note on ${title}`}
          value={layout.sectionNotes[id] ?? ""}
          rows={3}
          maxLength={SECTION_NOTE_MAX_LENGTH}
          onChange={(event) => setNote(id, event.target.value)}
          className="ws-input w-full px-2.5 py-2 text-sm border"
          style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.body }}
        />
      </div>
      {isHidden && hasNote && <p className="pb-1" style={QUIET}>Your note is kept, but does not print while this part is left out.</p>}
    </li>
  );
}

interface ReportSectionsFormProps {
  state: ReportLayoutState;
  /** Null when there is no priced plan to add. */
  kitchen: ReportKitchen | null;
  onOpenKitchen: () => void;
}

export default function ReportSectionsForm({ state, kitchen, onOpenKitchen }: ReportSectionsFormProps) {
  const { layout, setIncludeKitchen, isKept } = state;
  const printed = REPORT_SECTION_ORDER.length - layout.hidden.length;
  return (
    <div>
      <fieldset>
        <legend className="mb-1" style={QUIET}>
          <span role="status">{printed} of {REPORT_SECTION_ORDER.length} parts will print.</span> Parts you leave out are named on the cover, and the others keep their numbers.
        </legend>
        <ul style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
          {REPORT_SECTION_ORDER.map((id, index) => <SectionRow key={id} id={id} number={index + 1} state={state} />)}
        </ul>
      </fieldset>

      <div className="py-3">
        <label className="flex items-start gap-2.5 text-sm leading-snug" style={{ ...TEXT, color: kitchen ? COLORS.ink : COLORS.inkMuted }}>
          <input type="checkbox" className="mt-0.5 shrink-0" checked={layout.includeKitchen && kitchen !== null} disabled={kitchen === null} onChange={(event) => setIncludeKitchen(event.target.checked)} />
          Add the kitchen plan at the end
        </label>
        <p className="mt-1" style={QUIET}>
          {kitchen
            ? `${kitchen.scope}, ${kitchen.expected} expected. ${kitchen.priceTag}.`
            : "There is no kitchen plan with a priced item here yet. "}
          {!kitchen && <TextAction onClick={onOpenKitchen} className="!text-xs">Open the kitchen plan</TextAction>}
        </p>
      </div>

      <SourceNote>
        {isKept
          ? "These choices and notes are kept in this browser, for this property only."
          : "Your browser is not allowing these to be kept, so they apply to this visit only."}
      </SourceNote>
    </div>
  );
}
