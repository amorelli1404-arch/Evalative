"use client";

/**
 * components/assistant/AskButton.tsx
 *
 * The button in the dashboard's top bar that opens the assistant, and its icon.
 */

import { openAssistant, warmAssistant } from "./openAssistant";

export function AskIcon({ size = 18 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 6.8A1.8 1.8 0 0 1 5.8 5h12.4A1.8 1.8 0 0 1 20 6.8v8.4a1.8 1.8 0 0 1-1.8 1.8H11l-4.5 3.4V17h-.7A1.8 1.8 0 0 1 4 15.2z" />
    </svg>
  );
}

const WARMING = { onPointerEnter: warmAssistant, onFocus: warmAssistant };

export function AskBarButton({ className }: { className: string }) {
  return (
    <button type="button" className={className} aria-label="Ask a question" aria-haspopup="dialog" {...WARMING} onClick={(event) => openAssistant(event.currentTarget)}>
      <AskIcon />
      <span>Ask</span>
    </button>
  );
}
