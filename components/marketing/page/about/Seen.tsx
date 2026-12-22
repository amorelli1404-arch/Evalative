"use client";

// components/marketing/page/about/Seen.tsx
//
// A box that says when it has been seen (useSeen), so that the parts around it
// can stay on the server. Only html.motion-ok holds anything back for it.

import { useRef, type ReactNode } from "react";
import { useSeen } from "../../cards/useSeen";

export default function Seen({ share, className = "", children }: { share?: number; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useSeen(ref, share);
  return (
    <div ref={ref} className={`needs-seen ${className}`}>
      {children}
    </div>
  );
}
