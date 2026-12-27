"use client";

/**
 * components/assistant/AskButton.tsx
 *
 * The two quiet ways into the assistant that stand in a page: a link under the
 * homepage's questions, which without JS leads to the FAQ, and a button in the
 * dashboard's top bar.
 */

import { useEffect, useState, type KeyboardEvent, type MouseEvent } from "react";
import { openAssistant, warmAssistant } from "./openAssistant";

export function AskIcon({ size = 18 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 6.8A1.8 1.8 0 0 1 5.8 5h12.4A1.8 1.8 0 0 1 20 6.8v8.4a1.8 1.8 0 0 1-1.8 1.8H11l-4.5 3.4V17h-.7A1.8 1.8 0 0 1 4 15.2z" />
    </svg>
  );
}

const WARMING = { onPointerEnter: warmAssistant, onFocus: warmAssistant };

export function AskLink({ className }: { className: string }) {
  const [isButton, setIsButton] = useState(false);
  useEffect(() => setIsButton(true), []);
  const onClick = (event: MouseEvent<HTMLElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openAssistant(event.currentTarget);
  };
  // Enter presses a link by itself, Space only a button.
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== " ") return;
    event.preventDefault();
    if (!event.repeat) openAssistant(event.currentTarget);
  };
  return (
    <a href="/faq" className={className} {...(isButton ? { role: "button", "aria-haspopup": "dialog" as const } : {})} {...WARMING} onClick={onClick} onKeyDown={onKeyDown}>
      Ask a question
    </a>
  );
}

export function AskBarButton({ className }: { className: string }) {
  return (
    <button type="button" className={className} aria-label="Ask a question" aria-haspopup="dialog" {...WARMING} onClick={(event) => openAssistant(event.currentTarget)}>
      <AskIcon />
      <span>Ask</span>
    </button>
  );
}
