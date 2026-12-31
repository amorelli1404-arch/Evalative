"use client";

/** components/dashboard/agencyAssistant/useCopy.ts: copies a text and says what became of it. */

import { useState } from "react";

export function useCopy(): { said: string; say: (text: string) => void; copy: (text: string) => Promise<void> } {
  const [said, say] = useState("");
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      say("Copied.");
    } catch {
      say("Copying was blocked. Select the text instead.");
    }
  };
  return { said, say, copy };
}
