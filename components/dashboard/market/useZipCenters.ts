"use client";

/** components/dashboard/market/useZipCenters.ts: where ZIP codes are, from the Census Bureau's public table (scripts/build-zip-centers.py). Only the files for the first digits asked for are read, once. Nothing about the agency is sent: they are files of this site. */

import { useEffect, useMemo, useState } from "react";
import { ZIP_CODE, type Place, type ZipCenters } from "../../../lib/marketMap";

const NONE: ZipCenters = new Map();
const files = new Map<string, Promise<ZipCenters>>();

function readFile(digit: string): Promise<ZipCenters> {
  const known = files.get(digit);
  if (known !== undefined) return known;
  const reading = fetch(`/zip-centers/${digit}.json`).then(async (response) => {
    if (!response.ok) throw new Error(`ZIP code centers: ${response.status}`);
    return new Map(Object.entries((await response.json()) as Record<string, Place>));
  });
  files.set(digit, reading);
  // Asked again next time.
  reading.catch(() => files.delete(digit));
  return reading;
}

export interface ZipCentersState {
  centers: ZipCenters;
  hasFailed: boolean;
}

export function useZipCenters(areas: readonly string[]): ZipCentersState {
  const digits = Array.from(new Set(areas.filter((area) => ZIP_CODE.test(area)).map((zip) => zip[0]))).sort().join("");
  const [read, setRead] = useState<{ digits: string; centers: ZipCenters; hasFailed: boolean }>({ digits: "", centers: NONE, hasFailed: false });
  useEffect(() => {
    let isWanted = true;
    void Promise.allSettled(digits.split("").filter((digit) => digit !== "").map(readFile)).then((results) => {
      if (!isWanted) return;
      setRead({ digits, centers: new Map(results.flatMap((result) => (result.status === "fulfilled" ? Array.from(result.value) : []))), hasFailed: results.some(({ status }) => status === "rejected") });
    });
    return () => { isWanted = false; };
  }, [digits]);
  return useMemo(() => ({ centers: read.centers, hasFailed: read.hasFailed }), [read]);
}
