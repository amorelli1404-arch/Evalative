"use client";

/**
 * components/dashboard/clients/FitReasons.tsx
 *
 * Why a home fits what a client looks for, or does not: every wish with what
 * was asked for and what the home has, and in words whether it is met.
 */

import type { WishCheck, WishState } from "../../../lib/buyerMatch";
import { COLORS, TYPE } from "../theme";

const STATES: Record<WishState, { label: string; color: string }> = {
  met: { label: "Meets", color: COLORS.moss },
  notMet: { label: "Does not meet", color: COLORS.clay },
  unknown: { label: "Not known", color: COLORS.ochre },
};

export default function FitReasons({ checks }: { checks: readonly WishCheck[] }) {
  return (
    <ul className="grid gap-x-6 gap-y-1 lg:grid-cols-2">
      {checks.map(({ key, label, wanted, home, state }) => (
        <li key={key} className="min-w-0 break-words" style={{ ...TYPE.body, color: COLORS.ink }}>
          <span style={{ fontWeight: 600, color: STATES[state].color }}>{STATES[state].label}</span>: {label.toLowerCase()} {wanted}. This home: {home}.
        </li>
      ))}
    </ul>
  );
}
