/**
 * components/assistant/useSheet.ts
 *
 * On a phone the window is a sheet at the foot of the screen. When the
 * keyboard comes up, iOS leaves fixed parts behind it: the sheet then stands
 * on the keyboard, and is no higher than what is left to see.
 */

import { useEffect, useState, type RefObject } from "react";

const PHONE = "(max-width: 639px)";

export function useSheet(ref: RefObject<HTMLElement | null>): boolean {
  const [isPhone, setIsPhone] = useState(() => window.matchMedia(PHONE).matches);

  useEffect(() => {
    const query = window.matchMedia(PHONE);
    const onChange = () => setIsPhone(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const seen = window.visualViewport;
    const sheet = ref.current;
    if (!isPhone || !seen || !sheet) return;
    const place = () => {
      // Zoomed in by hand, the page moves under the fingers: the sheet stays where it is.
      const isZoomed = seen.scale > 1.02;
      const hidden = isZoomed ? 0 : Math.max(0, window.innerHeight - seen.height - seen.offsetTop);
      sheet.style.bottom = hidden > 0 ? `${Math.round(hidden)}px` : "";
      sheet.style.maxHeight = hidden > 0 ? `${Math.round(seen.height - 8)}px` : "";
    };
    place();
    seen.addEventListener("resize", place);
    seen.addEventListener("scroll", place);
    return () => {
      seen.removeEventListener("resize", place);
      seen.removeEventListener("scroll", place);
      sheet.style.bottom = sheet.style.maxHeight = "";
    };
  }, [isPhone, ref]);

  return isPhone;
}
