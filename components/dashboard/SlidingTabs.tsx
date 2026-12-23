"use client";

/** A choice of a few views as one row of buttons, with a solid marker that slides to the chosen one. */

import { motion } from "framer-motion";
import { useId } from "react";
import { MARKER_MOVE } from "./motion";
import { handleRadioKeys, radioTabIndex } from "./radioKeys";
import { COLORS, TYPE } from "./theme";

export interface SlidingTab<Key extends string> {
  key: Key;
  label: string;
  /** The page around the tabs says why. */
  isDisabled?: boolean;
}

interface SlidingTabsProps<Key extends string> {
  label: string;
  options: readonly SlidingTab<Key>[];
  active: Key;
  onChange: (key: Key) => void;
  className?: string;
}

export default function SlidingTabs<Key extends string>({ label, options, active, onChange, className = "" }: SlidingTabsProps<Key>) {
  const id = useId();
  const hasChoice = options.some((option) => option.key === active);
  return (
    <div role="radiogroup" aria-label={label} onKeyDown={handleRadioKeys} className={`ws-stage-well no-print grid grid-flow-col auto-cols-fr gap-1 p-1 ${className}`}>
      {options.map((option, index) => {
        const isOn = option.key === active;
        return (
          <button
            key={option.key}
            type="button"
            role="radio"
            aria-checked={isOn}
            disabled={option.isDisabled}
            tabIndex={radioTabIndex(isOn, index, hasChoice)}
            onClick={() => onChange(option.key)}
            className="ws-stage-tab px-3 disabled:cursor-not-allowed"
            style={{ ...TYPE.caption, fontWeight: isOn ? 650 : 500, color: option.isDisabled ? COLORS.inkFaint : undefined }}
          >
            {isOn && <motion.span layoutId={id} layoutDependency={active} aria-hidden="true" className="ws-tab-marker" transition={MARKER_MOVE} />}
            <span className="relative whitespace-nowrap">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
