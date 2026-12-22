"use client";

/**
 * components/dashboard/kitchen/controls.tsx
 *
 * Small inputs shared by the renovation screens.
 */

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { formatNumberDraft, readNumberDraft } from "../../../lib/numberDraft";
import SlidingTabs from "../SlidingTabs";
import { Notice } from "../cards";
import { COLORS, FONT_FAMILY, TYPE } from "../theme";
import { INPUT_STYLE } from "../ui";
import styles from "./controls.module.css";

export interface Choice<T extends string> {
  value: T;
  label: string;
}

/** Room for a label at the size SlidingTabs sets it, with its padding. */
const CHAR_PX = 7.7;
const CHOICE_PADDING_PX = 28;
/** Past this the choices stop spreading, so a short group does not run across a wide card. */
const MAX_STRETCH = 1.4;

/** Mutually exclusive options on the shared SlidingTabs control. They wrap into even rows where they do not fit, and print as the chosen one. */
export function ChoiceGroup<T extends string>({
  label, value, choices, onChange,
}: { label: string; value: T | null; choices: readonly Choice<T>[]; onChange: (value: T) => void }) {
  const chosen = choices.find((choice) => choice.value === value);
  const count = choices.length;
  const choiceMin = Math.ceil(Math.max(0, ...choices.map((choice) => choice.label.length)) * CHAR_PX + CHOICE_PADDING_PX);
  const layout = { "--count": count, "--half": count > 3 ? Math.ceil(count / 2) : 1, "--choice-min": `${choiceMin}px`, maxWidth: Math.round(count * choiceMin * MAX_STRETCH) } as CSSProperties;
  return (
    <div style={layout}>
      <SlidingTabs label={label} options={choices.map((choice) => ({ key: choice.value, label: choice.label }))} active={value ?? ("" as T)} onChange={onChange} className={styles.choices} />
      <span className="hidden print:inline" style={{ ...TYPE.caption, color: COLORS.ink }}>{chosen?.label ?? "Not chosen"}</span>
    </div>
  );
}

/** A named choice: what it is on the left, the control on the right. `isNarrow` is for fields set two to a row. */
export function Field({ label, hint, children, isNarrow = false }: { label: string; hint?: string; children: ReactNode; isNarrow?: boolean }) {
  return (
    <div className={`py-3 grid gap-x-6 gap-y-2 md:items-center ${isNarrow ? "md:grid-cols-[120px_minmax(0,1fr)]" : "md:grid-cols-[180px_minmax(0,1fr)]"}`} style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <div>
        <span className="block" style={{ ...TYPE.caption, fontWeight: 600, color: COLORS.ink }}>{label}</span>
        {hint && <span className="block mt-0.5" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function readOptionalNumber(text: string, allowZero: boolean): number | undefined {
  const parsed = readNumberDraft(text);
  return parsed !== null && (parsed > 0 || (allowZero && parsed === 0)) ? parsed : undefined;
}

/**
 * A number the user may leave empty; empty reports `undefined`. Zero counts as
 * empty unless `allowZero`. The text being typed is kept, so "0.5" can be typed through "0".
 */
export function OptionalNumber({
  label, unit, value, placeholder, onChange, compact = false, allowZero = false,
}: { label: string; unit?: string; value: number | undefined; placeholder?: string; onChange: (value: number | undefined) => void; compact?: boolean; allowZero?: boolean }) {
  const shown = value === undefined ? "" : formatNumberDraft(value);
  const [draft, setDraft] = useState(shown);
  // A change from outside (a reset, a loaded plan) replaces the text.
  useEffect(() => {
    setDraft((current) => {
      if (readOptionalNumber(current, allowZero) === value) return current;
      return value === undefined ? "" : formatNumberDraft(value);
    });
  }, [value, allowZero]);
  const input = (
    <span className="flex items-center gap-2">
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step="any"
        aria-label={compact ? label : undefined}
        value={draft}
        placeholder={placeholder}
        onChange={(event) => {
          setDraft(event.target.value);
          onChange(readOptionalNumber(event.target.value, allowZero));
        }}
        onBlur={() => setDraft(shown)}
        className={`ws-input border px-3 tabular-nums ${compact ? "w-24 h-10 text-sm" : "w-full min-w-0 h-11 text-[15px]"}`}
        style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.mono }}
      />
      {unit && <span className="shrink-0" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{unit}</span>}
    </span>
  );
  if (compact) return input;
  return (
    <label className="block min-w-0">
      <span className="block mb-1.5" style={{ ...TYPE.fieldLabel, fontWeight: 400, color: COLORS.inkMuted }}>{label}</span>
      {input}
    </label>
  );
}

export function CheckRow({ label, checked, onChange, note }: { label: string; checked: boolean; onChange: (checked: boolean) => void; note?: string }) {
  return (
    <label className="flex items-start gap-3 min-h-[40px] py-2 cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0" style={{ accentColor: COLORS.accent }} />
      <span>
        <span className="block" style={{ ...TYPE.caption, color: checked ? COLORS.ink : COLORS.inkMuted }}>{label}</span>
        {note && <span className="block" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{note}</span>}
      </span>
    </label>
  );
}

/** The heading of one numbered step. */
export function StageHeading({ number, title, children }: { number: string; title: string; children?: ReactNode }) {
  return (
    <header className="mb-4">
      <div className="flex items-center gap-3">
        <span className="shrink-0 px-2 py-0.5 tabular-nums" style={{ ...TYPE.fieldLabel, color: COLORS.accent, backgroundColor: COLORS.accentSoft, borderRadius: "var(--ws-radius)" }}>{number}</span>
        <h3 style={{ ...TYPE.sectionTitle, color: COLORS.ink }}>{title}</h3>
      </div>
      {children && <p className="mt-2 max-w-3xl" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{children}</p>}
    </header>
  );
}

export function Warning({ children }: { children: ReactNode }) {
  return <Notice tone="warning"><span style={{ color: COLORS.ink }}>{children}</span></Notice>;
}
