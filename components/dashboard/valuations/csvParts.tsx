"use client";

/**
 * components/dashboard/valuations/csvParts.tsx
 *
 * What every import from a CSV file is made of: choosing the file and
 * matching its columns. The file is read in this browser only.
 */

import { useRef, type ReactNode } from "react";
import { MAX_FILE_BYTES, readTable, type CsvTable } from "../../../lib/csvImport";
import { SecondaryButton } from "../cards";
import { SelectField } from "../personal/fields";
import { COLORS, TYPE } from "../theme";

export interface OpenFile {
  name: string;
  table: CsvTable;
}

interface ColumnMappingProps<Field extends string> {
  fields: readonly { key: Field; label: string; isRequired: boolean }[];
  table: CsvTable;
  mapping: Record<Field, number | null>;
  onChange: (mapping: Record<Field, number | null>) => void;
}

export function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 pt-5" style={{ borderTop: `1px solid ${COLORS.hairline}` }}>
      <h4 style={{ ...TYPE.subTitle, color: COLORS.ink }}>{title}</h4>
      {children}
    </section>
  );
}

/** The button that opens the computer's own window for choosing a file. */
export function FileButton({ label, accept, children, onChoose }: { label: string; accept: string; children: ReactNode; onChoose: (file: File) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        aria-label={label}
        tabIndex={-1}
        className="sr-only"
        onChange={(event) => {
          const chosen = event.target.files?.[0];
          // Cleared, so that choosing the same file again after changing it is noticed.
          event.target.value = "";
          if (chosen) onChoose(chosen);
        }}
      />
      <SecondaryButton size="md" onClick={() => inputRef.current?.click()}>{children}</SecondaryButton>
    </>
  );
}

/** `template` is a blank file with the column names, to fill in. */
export function FilePicker({ file, template, onOpen, onProblem }: { file: OpenFile | null; template: { headers: string; fileName: string }; onOpen: (file: OpenFile) => void; onProblem: (problem: string) => void }) {
  const read = async (chosen: File) => {
    if (chosen.size > MAX_FILE_BYTES) return onProblem("This file is larger than 2 MB. Export fewer homes and try again.");
    try {
      const table = readTable(await chosen.text());
      if ("error" in table) onProblem(table.error);
      else onOpen({ name: chosen.name, table });
    } catch {
      onProblem("This browser could not read the file. Choose it again.");
    }
    return undefined;
  };
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <FileButton label="CSV file" accept=".csv,text/csv" onChoose={(chosen) => void read(chosen)}>{file ? "Choose another file" : "Choose a CSV file"}</FileButton>
      {file ? <p className="min-w-0 break-words" style={{ ...TYPE.body, color: COLORS.ink }}>{file.name}, {file.table.rows.length} {file.table.rows.length === 1 ? "row" : "rows"}</p> : <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(`${template.headers}\r\n`)}`} download={template.fileName} className="ws-link inline-flex items-center min-h-[44px]" style={{ ...TYPE.body, color: COLORS.ink }}>Download a blank template</a>}
    </div>
  );
}

/** One choice of column for each field, with an example from the file. */
export function ColumnMapping<Field extends string>({ fields, table, mapping, onChange }: ColumnMappingProps<Field>) {
  const options = table.headers.map((header, index) => ({ value: String(index), label: header }));
  const example = (index: number | null): string | undefined => {
    const cell = index === null ? undefined : table.rows.find(({ cells }) => cells[index])?.cells[index];
    return cell === undefined ? undefined : `For example: ${cell.length > 40 ? `${cell.slice(0, 40)}…` : cell}`;
  };
  return (
    <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-5">
      {fields.map(({ key, label, isRequired }) => (
        <SelectField
          key={key}
          label={isRequired ? label : `${label} (optional)`}
          value={mapping[key] === null ? "" : String(mapping[key])}
          options={options}
          emptyLabel="Not in this file"
          hint={example(mapping[key])}
          error={isRequired && mapping[key] === null ? "Choose the column that has it." : undefined}
          onChange={(value) => onChange({ ...mapping, [key]: value === "" ? null : Number(value) })}
        />
      ))}
    </div>
  );
}
