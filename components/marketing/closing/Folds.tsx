"use client";

import { useRef, type ReactNode } from "react";
import { useFolds } from "./useFolds";

/** Several folds (Fold.tsx) that open and shut smoothly, for a page that is made on the server. */
export default function Folds({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useFolds(ref);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
