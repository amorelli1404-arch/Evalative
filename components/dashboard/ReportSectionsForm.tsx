"use client";

/**
 * components/dashboard/ReportSectionsForm.tsx
 *
 * Which sections of the property report to print, an optional note on each,
 * and whether the kitchen plan goes at the end. Rules live in
 * lib/reportLayout.ts.
 */

import { useId, useRef, useState } from "react";
import { REPORT_SECTION_ORDER, REPORT_SECTION_TITLES, type ReportSectionId } from "../../lib/reportDocument";
import type { ReportKitchen } from "../../lib/reportKitchen";
import { SECTION_NOTE_MAX_LENGTH, isLockedSection, sectionNote, type ReportLayout } from "../../lib/reportLayout";
import { Collapse } from "./motion";
import styles from "./reportStudio.module.css";
import { COLORS, FONT_FAMILY, TYPE } from "./theme";
import { INPUT_STYLE, SourceNote, TextAction } from "./ui";
import type { ReportLayoutState } from "./useReportLayout";

const TEXT = { ...TYPE.caption, color: COLORS.ink } as const;
const QUIET = { ...TYPE.source, color: COLORS.inkMuted } as const;
const RULE = `1px solid ${COLORS.hairline}`;

/** "11 of 14 sections": what will print, out of all there are. */
export function sectionCount(layout: ReportLayout): string {
  return `${REPORT_SECTION_ORDER.length - layout.hidden.length} of ${REPORT_SECTION_ORDER.length} sections`;
}

function NoteField({ id, title, state }: { id: ReportSectionId; title: string; state: ReportLayoutState }) {
  return (
    <div className="pl-[30px] pb-3 pt-1">
      <textarea
        aria-label={`Your note on ${title}`}
        autoFocus
        value={state.layout.sectionNotes[id] ?? ""}
        rows={3}
        maxLength={SECTION_NOTE_MAX_LENGTH}
        onChange={(event) => state.setNote(id, event.target.value)}
        className="ws-input w-full px-3 py-2 text-sm border"
        style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.body }}
      />
      <p style={QUIET}>Prints at the end of this section, marked as yours.</p>
    </div>
  );
}

function SectionRow({ id, number, state }: { id: ReportSectionId; number: number; state: ReportLayoutState }) {
  const { layout, setHidden } = state;
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const noteButtonRef = useRef<HTMLButtonElement>(null);
  const noteId = useId();
  const reasonId = useId();
  const title = REPORT_SECTION_TITLES[id];
  const isLocked = isLockedSection(id);
  const isHidden = layout.hidden.includes(id);
  const note = sectionNote(layout, id);

  return (
    <li
      style={{ borderBottom: RULE }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !isNoteOpen) return;
        setIsNoteOpen(false);
        noteButtonRef.current?.focus();
      }}
    >
      <div className="flex items-center gap-2">
        <label className="flex flex-1 min-w-0 items-center gap-2.5 min-h-[40px] py-1" style={{ ...TEXT, lineHeight: 1.3, color: isHidden ? COLORS.inkMuted : COLORS.ink, cursor: isLocked ? "default" : "pointer" }}>
          <input type="checkbox" className={styles.check} checked={!isHidden} disabled={isLocked} aria-describedby={isLocked ? reasonId : undefined} onChange={(event) => setHidden(id, !event.target.checked)} />
          <span className="w-5 shrink-0 text-right tabular-nums" style={{ color: COLORS.inkFaint }}>{number}</span>
          <span className="min-w-0">{title}</span>
        </label>
        {isLocked && <span id={reasonId} className="shrink-0 px-1.5" style={{ ...QUIET, borderRadius: 6, border: `1px solid ${COLORS.lineStrong}` }}>Required</span>}
        <button ref={noteButtonRef} type="button" aria-expanded={isNoteOpen} aria-controls={noteId} onClick={() => setIsNoteOpen((open) => !open)} className={`${styles.noteButton} shrink-0`} style={{ ...TYPE.source, color: note ? COLORS.accent : undefined }}>
          <span aria-hidden="true">{isNoteOpen ? "Close" : note ? "Edit note" : "+ Note"}</span>
          <span className="sr-only">{isNoteOpen ? "Close the" : note ? "Edit your" : "Add a"} note on {title}</span>
        </button>
      </div>
      <Collapse isOpen={isNoteOpen} id={noteId}><NoteField id={id} title={title} state={state} /></Collapse>
      {note && !isNoteOpen && <p className="pl-[30px] pb-2 truncate" style={QUIET}>Your note: {note}</p>}
      {note && isHidden && <p className="pl-[30px] pb-2" style={QUIET}>The note is kept, but does not print while this section is left out.</p>}
    </li>
  );
}

function KitchenRow({ state, kitchen, onOpenKitchen }: ReportSectionsFormProps) {
  const { layout, setIncludeKitchen } = state;
  return (
    <div className="py-1.5">
      <label className="flex items-center gap-2.5 min-h-[40px]" style={{ ...TEXT, color: kitchen ? COLORS.ink : COLORS.inkMuted }}>
        <input type="checkbox" className={styles.check} checked={layout.includeKitchen && kitchen !== null} disabled={kitchen === null} onChange={(event) => setIncludeKitchen(event.target.checked)} />
        Add the kitchen plan at the end
      </label>
      <p className="pl-[30px]" style={QUIET}>
        {kitchen
          ? `${kitchen.scope}, ${kitchen.expected} expected. ${kitchen.priceTag}.`
          : "There is no kitchen plan with a priced item here yet. "}
        {!kitchen && <TextAction onClick={onOpenKitchen}>Open the kitchen plan</TextAction>}
      </p>
    </div>
  );
}

interface ReportSectionsFormProps {
  state: ReportLayoutState;
  /** Null when there is no priced plan to add. */
  kitchen: ReportKitchen | null;
  onOpenKitchen: () => void;
}

export default function ReportSectionsForm(props: ReportSectionsFormProps) {
  const { state } = props;
  return (
    <div>
      <fieldset>
        <legend className="mb-2" style={QUIET}>
          Sections you leave out are named on page one, and the others keep their numbers. The ones that explain the figures and their limits always print.
        </legend>
        <ul style={{ borderTop: RULE }}>
          {REPORT_SECTION_ORDER.map((id, index) => <SectionRow key={id} id={id} number={index + 1} state={state} />)}
        </ul>
      </fieldset>
      <KitchenRow {...props} />
      <div className="mt-3">
        <SourceNote>
          {state.isKept
            ? "These choices and notes are kept in this browser, for this property only."
            : "Your browser is not allowing these to be kept, so they apply to this visit only."}
        </SourceNote>
      </div>
    </div>
  );
}
