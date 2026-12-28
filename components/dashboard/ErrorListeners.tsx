"use client";

/**
 * components/dashboard/ErrorListeners.tsx
 *
 * Reports what fails outside a render, such as a button's own work, which no
 * error boundary sees. It shows nothing.
 */

import { useEffect } from "react";
import { reportError } from "../../lib/reportError";

export default function ErrorListeners() {
  useEffect(() => {
    const onError = (event: ErrorEvent) => reportError(event.error, "window");
    const onRejection = (event: PromiseRejectionEvent) => reportError(event.reason, "promise");
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
