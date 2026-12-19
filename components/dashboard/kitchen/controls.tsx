"use client";

/**
 * components/dashboard/kitchen/controls.tsx
 *
 * Small inputs shared by the kitchen renovation screens.
 */

import { useEffect, useState, type ReactNode } from "react";
import { formatNumberDraft, readNumberDraft } from "../../../lib/numberDraft";
import { handleRadioKeys, radioTabIndex } from "../radioKeys";
import { COLORS, FONT_FAMILY } from "../theme";
import { INPUT_STYLE } from "../ui";

export interface Choice<T extends string> {
  value: T;
  label: string;
}

/** A row of mutually exclusive options, shown as flat buttons. */
export function ChoiceGroup<T extends string>({
  label, value, choices, onChange,
}: { label: string; value: T | null; choices: readonly Choice<T>[]; onChange: (value: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={handleRadioKeys} className="flex flex-wrap gap-1.5">
      {choices.map((choice, index) => {
        const isActive = choice.value === value;
        return (
          <button
            key={choice.value}
            type="button"
            role="radio"
            aria-checked={isActive}
            tabIndex={radioTabIndex(isActive, index, choices.some((c) => c.value === value))}
            onClick={() => onChange(choice.value)}
            className="px-3 py-2 text-[13px] border transition-colors"
            style={{
              fontFamily: FONT_FAMILY.body,
              borderColor: isActive ? COLORS.moss : COLORS.lineStrong,
              backgroundColor: isActive ? COLORS.mossSoft : "transparent",
              color: isActive ? COLORS.ink : COLORS.inkMuted,
            }}
          >
            {choice.label}
          </button>
        );
      })}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="py-4" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 mb-2.5">
        <span className="text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink, fontWeight: 500 }}>{label}</span>
        {hint && <span className="text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{hint}</span>}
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
        className={`ws-input border px-2.5 text-sm ${compact ? "w-24 py-1.5" : "w-full py-2"}`}
        style={{ ...INPUT_STYLE, fontFamily: FONT_FAMILY.mono }}
      />
      {unit && <span className="text-xs shrink-0" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{unit}</span>}
    </span>
  );
  if (compact) return input;
  return (
    <label className="block">
      <span className="text-[10.5px] uppercase block mb-1.5" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.1em" }}>{label}</span>
      {input}
    </label>
  );
}

export function CheckRow({ label, checked, onChange, note }: { label: string; checked: boolean; onChange: (checked: boolean) => void; note?: string }) {
  return (
    <label className="flex items-start gap-3 py-2 cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="mt-1" style={{ accentColor: COLORS.forest }} />
      <span>
        <span className="block text-sm" style={{ fontFamily: FONT_FAMILY.body, color: checked ? COLORS.ink : COLORS.inkMuted }}>{label}</span>
        {note && <span className="block text-[11px]" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{note}</span>}
      </span>
    </label>
  );
}

/** Numbered stage heading: "01 · Photos". */
export function StageHeading({ number, title, children }: { number: string; title: string; children?: ReactNode }) {
  return (
    <header className="mb-6">
      <span className="block text-[11px] mb-2" style={{ fontFamily: FONT_FAMILY.mono, color: COLORS.moss, letterSpacing: "0.08em" }}>{number}</span>
      <h3 className="text-2xl" style={{ fontFamily: FONT_FAMILY.display, fontWeight: 600, color: COLORS.ink, letterSpacing: "-0.01em" }}>{title}</h3>
      {children && <p className="mt-2 text-sm max-w-2xl leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>{children}</p>}
    </header>
  );
}

export function Warning({ children }: { children: ReactNode }) {
  return (
    <p role="note" className="text-xs py-2.5 px-3 leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ochre, backgroundColor: COLORS.ochreSoft, borderLeft: `2px solid ${COLORS.ochre}` }}>
      {children}
    </p>
  );
}
