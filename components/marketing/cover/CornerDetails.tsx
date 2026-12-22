"use client";

import { useEffect, useState } from "react";
import { sunsetLabel } from "../../../lib/sunset";

/**
 * The two small facts in the cover's upper corners: where the photo is, and
 * when the sun sets there today. The time is calculated in the browser
 * (lib/sunset.ts), so its place is kept empty until then and without JS.
 */
export default function CornerDetails() {
  const [time, setTime] = useState<string | null>(null);
  useEffect(() => {
    try {
      setTime(sunsetLabel(new Date()));
    } catch {
      // A browser without the time zone's data: the corner stays empty.
    }
  }, []);

  return (
    <div className="cover-corners">
      <p>
        Photo: Los Angeles
        <span>34.05° N, 118.24° W</span>
      </p>
      <p style={{ visibility: time ? "visible" : "hidden" }}>
        Sunset in LA today
        <span>{time ?? "0:00 PM"}</span>
      </p>
    </div>
  );
}
