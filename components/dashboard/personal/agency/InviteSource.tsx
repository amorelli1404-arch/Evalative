"use client";

/**
 * components/dashboard/personal/agency/InviteSource.tsx
 *
 * Where the list of people comes from. Pasting stands first: it works from
 * any spreadsheet or email, also for somebody who never saved a CSV file. The
 * text of a file comes into the same box, so a mistake can be put right there.
 */

import { useEffect, useRef, useState } from "react";
import { EXCEL_FILE, MAX_FILE_BYTES, fileProblem } from "../../../../lib/csvImport";
import { SecondaryButton } from "../../cards";
import { TextAction } from "../../ui";
import { FileButton } from "../../valuations/csvParts";
import { Area } from "../leads/controls";
import { BODY } from "./rows";

/** Excel files can be chosen, so that whoever does hears what to do instead. */
const ACCEPT = ".csv,.txt,.tsv,.xlsx,.xls,text/csv,text/plain";
const TOO_LARGE = "This list is larger than 2 MB. Copy only the names, email addresses and teams, and paste them here.";
const NOT_READ = "This browser could not read the file. Choose it again, or copy the rows and paste them here.";

/** Excel saves CSV files in the older Windows letters, where José would lose his last one. */
async function textOf(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** The text of the file, or why it cannot be used and what works instead. */
async function readFile(file: File): Promise<{ text: string } | { error: string }> {
  if (file.size > MAX_FILE_BYTES) return { error: TOO_LARGE };
  try {
    const text = await textOf(file);
    const problem = fileProblem(text);
    if (problem === null) return { text };
    return { error: problem === EXCEL_FILE ? `${problem.slice(0, -1)}, or copy the rows and paste them here.` : `${problem} Copy the rows and paste them here instead.` };
  } catch {
    return { error: NOT_READ };
  }
}

interface InviteSourceProps {
  text: string;
  onText: (text: string) => void;
  /** Goes on to the check. Answers what is wrong with the list, or null. */
  onRead: (text: string) => string | null;
  onCancel: () => void;
}

export default function InviteSource({ text, onText, onRead, onCancel }: InviteSourceProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const focusList = () => form.current?.querySelector("textarea")?.focus();
  useEffect(focusList, []);

  const say = (wrong: string | null) => {
    setProblem(wrong);
    if (wrong !== null) focusList();
  };
  const open = async (file: File) => {
    const found = await readFile(file);
    say("error" in found ? found.error : onRead(found.text));
  };
  return (
    <form ref={form} noValidate className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); say(onRead(text)); }}>
      <Area
        label="Paste a list"
        hint="One email address on each line, or with commas between them. Or copy the rows out of Excel or Google Sheets, with names and teams if you have them. Copy the row with the column names too."
        error={problem ?? undefined}
        value={text}
        rows={7}
        maxLength={MAX_FILE_BYTES}
        onChange={(next) => { onText(next); setProblem(null); }}
      />
      <p style={BODY}>You see who will be invited before anything is sent. The list is read in your browser: only the addresses, names and teams of the people you invite are sent to Evalative.</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SecondaryButton size="md" type="submit">Check the list</SecondaryButton>
        <FileButton label="File with a list of people" accept={ACCEPT} onChoose={(file) => void open(file)}>Choose a file (CSV)</FileButton>
        <TextAction className="min-h-[44px]" onClick={onCancel}>Cancel</TextAction>
      </div>
    </form>
  );
}
