"use client";

import { useEffect } from "react";

/** Opens the question that the address names, e.g. /faq#is-this-an-appraisal. Draws nothing. */
export default function OpenLinked() {
  useEffect(() => {
    const open = () => {
      const target = document.getElementById(window.location.hash.slice(1));
      if (!(target instanceof HTMLDetailsElement) || target.open) return;
      target.open = true;
      requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return null;
}
