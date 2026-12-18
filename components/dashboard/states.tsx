"use client";

/**
 * components/dashboard/states.tsx
 *
 * The two shared in-between states of a data-backed section: waiting for
 * the data, and failing to get it. Loading shows quiet placeholder bars in
 * roughly the shape of what is coming and announces itself to screen
 * readers; an error says what failed and, when the section can ask again,
 * offers to.
 */

import { COLORS, FONT_FAMILY } from "./theme";

/** Placeholder bar widths, as a repeating pattern so blocks do not look like a solid slab. */
const BAR_WIDTHS = ["72%", "94%", "58%", "86%", "66%"];
const STAGGER_MS = 110;

interface LoadingStateProps {
  /** What is loading, e.g. "Loading market data". Shown and announced. */
  label: string;
  /** Number of placeholder bars. */
  lines?: number;
}

export function LoadingState({ label, lines = 4 }: LoadingStateProps) {
  return (
    <div role="status" aria-live="polite" className="max-w-2xl">
      <p className="text-[10.5px] uppercase mb-4" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted, letterSpacing: "0.14em" }}>
        {label}…
      </p>
      <div aria-hidden="true" className="flex flex-col gap-3">
        {Array.from({ length: lines }, (_, i) => (
          <div key={i} className="ws-skeleton" style={{ height: i === 0 ? 22 : 10, width: BAR_WIDTHS[i % BAR_WIDTHS.length], backgroundColor: COLORS.raised, animationDelay: `${i * STAGGER_MS}ms` }} />
        ))}
      </div>
    </div>
  );
}

interface ErrorStateProps {
  /** What could not be loaded, as a full sentence. */
  message: string;
  /** Asks for the data again. Leave out when the section has no way to. */
  onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div role="alert" className="max-w-2xl pl-4 py-1" style={{ borderLeft: `2px solid ${COLORS.clay}` }}>
      <p className="text-sm leading-relaxed" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>{message}</p>
      <p className="mt-1 text-xs" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.inkMuted }}>
        Nothing is shown in its place rather than a guess.
      </p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="ws-link no-print mt-3 text-sm" style={{ fontFamily: FONT_FAMILY.body, color: COLORS.ink }}>
          Try again
        </button>
      )}
    </div>
  );
}
