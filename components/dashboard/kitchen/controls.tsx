"use client";

/**
 * components/dashboard/kitchen/controls.tsx
 *
 * Small inputs shared by the workspace: a row of choices, a checkbox with
 * its label, and a warning.
 */

import type { CSSProperties, ReactNode } from "react";
import SlidingTabs from "../SlidingTabs";
import { Notice } from "../cards";
import { COLORS, TYPE } from "../theme";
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

export function CheckRow({ label, checked, onChange, note }: { label: string; checked: boolean; onChange: (checked: boolean) => void; note?: string }) {
  return (
    <label className="flex items-start gap-3 min-h-[44px] py-2 cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0" style={{ accentColor: COLORS.accent }} />
      <span>
        <span className="block" style={{ ...TYPE.caption, color: checked ? COLORS.ink : COLORS.inkMuted }}>{label}</span>
        {note && <span className="block" style={{ ...TYPE.source, color: COLORS.inkMuted }}>{note}</span>}
      </span>
    </label>
  );
}

export function Warning({ children }: { children: ReactNode }) {
  return <Notice tone="warning"><span style={{ color: COLORS.ink }}>{children}</span></Notice>;
}
