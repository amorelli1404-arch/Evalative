"use client";

import { useEffect, useRef } from "react";
import { COLORS, TYPE } from "../theme";

/**
 * Above a form that opens with what was typed on an earlier visit. Cancelling
 * is the way to a clean one. Such a form opens by itself with its page, so it
 * leaves the focus where it is, and only takes it when the button that was
 * pressed is gone.
 */
export default function ReturnedNote({ isShown, cancelLabel = "Cancel" }: { isShown: boolean; cancelLabel?: string }) {
  const noteRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (document.activeElement === document.body) noteRef.current?.focus({ preventScroll: true });
  }, []);
  if (!isShown) return null;
  return <p ref={noteRef} role="status" tabIndex={-1} style={{ ...TYPE.body, color: COLORS.ink }}>What you typed is still here. To let it go, choose &quot;{cancelLabel}&quot;.</p>;
}
