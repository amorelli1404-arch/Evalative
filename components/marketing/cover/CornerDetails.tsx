"use client";

import { useEffect, useState } from "react";
import { sunriseLabel } from "../../../lib/sunrise";

/**
 * Two small facts in the cover's upper corner: where the photo is, and when
 * the sun rises there today. The time is calculated in the browser
 * (lib/sunrise.ts), so its place is kept empty until then and without JS.
 */
export default function CornerDetails() {
  const [time, setTime] = useState<string | null>(null);
  useEffect(() => {
    try {
      setTime(sunriseLabel(new Date()));
    } catch {
      // A browser without the time zone's data: the corner stays empty.
    }
  }, []);

  return (
    <div className="cover-corners">
      <p>Photo: Los Angeles</p>
      <p style={{ visibility: time ? "visible" : "hidden" }}>Sunrise there today: {time ?? "0:00 AM"}</p>
    </div>
  );
}
