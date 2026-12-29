"use client";

import { useEffect, useState } from "react";
import { sunriseLabel } from "../../../lib/sunrise";

/**
 * When the sun rises today where the cover's photo was taken. The time is
 * calculated in the browser (lib/sunrise.ts), so its place is kept empty until
 * then and without JS.
 */
export default function SunriseToday() {
  const [time, setTime] = useState<string | null>(null);
  useEffect(() => {
    try {
      setTime(sunriseLabel(new Date()));
    } catch {
      // A browser without the time zone's data: the place stays empty.
    }
  }, []);

  return (
    <span className="cover-sunrise" style={{ visibility: time ? "visible" : "hidden" }}>
      , sunrise {time ?? "0:00 AM"}
    </span>
  );
}
