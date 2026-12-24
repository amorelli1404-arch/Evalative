/**
 * components/assistant/openAssistant.ts
 *
 * How a control anywhere on the site opens the assistant (Assistant.tsx
 * listens), and what it leaves for the next page of this visit. The window
 * itself is fetched on the first press, or a moment before it.
 */

export const ASK_EVENT = "evalative:ask";

export const loadPanel = () => import("./AssistantPanel");
export const loadWalk = () => import("./WalkCard");

/** `opener` gets the keyboard back when the assistant is closed. */
export function openAssistant(opener: HTMLElement): void {
  window.dispatchEvent(new CustomEvent<HTMLElement>(ASK_EVENT, { detail: opener }));
}

/** Failing here costs nothing: the press tries again. */
export const warmAssistant = (): void => void loadPanel().catch(() => undefined);

/** Started on one page, done on the next. */
export type Errand = "walk" | "guide";
const ERRAND_KEY = "evalative_assistant_next";

/** Session storage can be switched off: then the errand is simply not run. */
export function leaveErrand(errand: Errand): void {
  try {
    window.sessionStorage.setItem(ERRAND_KEY, errand);
  } catch {
    // Nothing to do: the page still opens.
  }
}

export function takeErrand(errand: Errand): boolean {
  try {
    if (window.sessionStorage.getItem(ERRAND_KEY) !== errand) return false;
    window.sessionStorage.removeItem(ERRAND_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Opens without an account, with every page in it. */
export const SAMPLE_DASHBOARD = "/demo-dashboard-max";

export const isDashboard = (pathname: string): boolean => pathname.startsWith("/demo-dashboard") || pathname.startsWith("/dashboard");
