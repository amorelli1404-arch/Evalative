"use client";

// components/marketing/page/LegalContents.tsx
//
// The contents of a legal page. From 1024px they stay in view beside the text,
// and a gold line marks the part one is reading. The links are plain links to
// the parts' ids, so they work without the script.

import { useEffect, useState } from "react";

export default function LegalContents({ items }: { items: { id: string; heading: string }[] }) {
  const [here, setHere] = useState(items[0]?.id);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    // The part that crosses a line a third of the way down the window is the one being read.
    const watch = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setHere(e.target.id)),
      { rootMargin: "-33% 0px -66% 0px" },
    );
    items.forEach(({ id }) => {
      const part = document.getElementById(id);
      if (part) watch.observe(part);
    });
    return () => watch.disconnect();
  }, [items]);

  return (
    <nav aria-label="Contents" className="legal__contents">
      <ol role="list">
        {items.map(({ id, heading }) => (
          <li key={id}>
            <a href={`#${id}`} aria-current={id === here ? "location" : undefined}>
              {heading}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
