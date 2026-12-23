"use client";

// components/marketing/page/pricing/JumpLink.tsx
//
// A link to a place on this page that flies there (light/scroll.ts) and hands
// it the focus. Without JS it is a plain anchor.

import type { AnchorHTMLAttributes, MouseEvent } from "react";
import { flyTo } from "../../light/scroll";

export function jumpTo(id: string, focus?: string) {
  const place = document.getElementById(id);
  if (!place) return false;
  void flyTo(place).then(() => {
    if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  });
  return true;
}

export default function JumpLink({ to, focus, ...rest }: { to: string; focus?: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const onClick = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (jumpTo(to, focus)) e.preventDefault();
  };
  return <a {...rest} href={`#${to}`} onClick={onClick} />;
}
