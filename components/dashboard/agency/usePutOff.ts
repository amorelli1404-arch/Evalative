"use client";

import { useState } from "react";

const LATER_PREFIX = "evalative.agency.later.v1";

/** Put off on this computer, for this agency (or for having none). */
export function usePutOff(what: string) {
  const key = `${LATER_PREFIX}:${what}`;
  const [version, setVersion] = useState(0);
  let isPutOff = version > 0;
  try {
    isPutOff = isPutOff || window.localStorage.getItem(key) !== null;
  } catch {
    // Storage is blocked: it is put off for this visit.
  }
  const putOff = () => {
    try {
      window.localStorage.setItem(key, "1");
    } catch {
      // As above.
    }
    setVersion((current) => current + 1);
  };
  return { isPutOff, putOff };
}
