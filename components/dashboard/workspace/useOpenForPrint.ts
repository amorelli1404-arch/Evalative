"use client";

/**
 * components/dashboard/workspace/useOpenForPrint.ts
 *
 * Folded parts that hold content, not just an explanation, are open on
 * paper: every <details data-print-open> inside the element is opened before
 * the browser prints and closed again afterwards. app/globals.css shows them
 * at full height at once.
 */

import { useEffect, type RefObject } from "react";

const CLOSED = "details[data-print-open]:not([open])";

export function useOpenForPrint(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    const open = () => {
      opened = Array.from(ref.current?.querySelectorAll<HTMLDetailsElement>(CLOSED) ?? []);
      opened.forEach((details) => { details.open = true; });
    };
    const restore = () => {
      opened.forEach((details) => { details.open = false; });
      opened = [];
    };
    window.addEventListener("beforeprint", open);
    window.addEventListener("afterprint", restore);
    return () => {
      window.removeEventListener("beforeprint", open);
      window.removeEventListener("afterprint", restore);
    };
  }, [ref]);
}
