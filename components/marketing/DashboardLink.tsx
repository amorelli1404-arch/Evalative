"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ComponentProps } from "react";

const RESTS = 160; // ms

/**
 * A link to the sample dashboard or to one's own, a large program by itself: a
 * plain <Link> would load and run it as soon as the link comes near the
 * screen, in the middle of a scroll. Here it is fetched once a mouse rests on
 * the link (not when the page scrolls it past the pointer) or the keyboard
 * reaches it. A finger starts its swipes anywhere, so a tap fetches it itself.
 */
export default function DashboardLink({ href, ...rest }: Omit<ComponentProps<typeof Link>, "href" | "prefetch"> & { href: string }) {
  const router = useRouter();
  const timer = useRef(0);
  const fetch = () => router.prefetch(href);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <Link
      {...rest}
      href={href}
      prefetch={false}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") timer.current = window.setTimeout(fetch, RESTS);
      }}
      onPointerLeave={() => window.clearTimeout(timer.current)}
      onPointerDown={() => window.clearTimeout(timer.current)} // the press fetches it
      onFocus={fetch}
    />
  );
}
