/**
 * components/assistant/startQuickGuide.ts
 *
 * Presses the dashboard's own "Quick guide" button, as soon as it is there
 * and answers: on a page that has just been opened its scripts may still be on
 * their way. Returns what stops the waiting.
 */

const BUTTON = 'button[aria-label="Quick guide"]';
const IS_OPEN = '[data-guide-ring], [role="dialog"][data-side]';
const EVERY = 350; // ms
const TRIES = 40;

export function startQuickGuide(): () => void {
  let tries = 0;
  let timer = 0;
  const attempt = () => {
    if (document.querySelector(IS_OPEN) || tries++ > TRIES) return;
    const button = Array.from(document.querySelectorAll<HTMLElement>(BUTTON)).find((el) => el.getClientRects().length > 0);
    button?.click();
    timer = window.setTimeout(attempt, button ? EVERY * 3 : EVERY);
  };
  attempt();
  return () => window.clearTimeout(timer);
}
