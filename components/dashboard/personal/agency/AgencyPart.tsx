"use client";

/**
 * components/dashboard/personal/agency/AgencyPart.tsx
 *
 * What the agency's reports show: its logo, its color and how to reach it.
 * An owner changes it; an agent sees it. The server refuses anybody else.
 */

import { useRef, useState } from "react";
import type { AgencyState } from "../../../../lib/api/agency";
import { readLogo } from "../../../../lib/agency/logoFile";
import type { BrandingField } from "../../../../lib/reportPersonalisation";
import { WORKSPACE_ANCHORS } from "../../../../lib/workspaceNav";
import { SecondaryButton } from "../../cards";
import { COLORS, TYPE } from "../../theme";
import { TextAction } from "../../ui";
import Part from "../Part";
import ContactFields from "./ContactFields";
import { useAgencyAction } from "./useAgencyAction";

type Agency = NonNullable<AgencyState["agency"]>;

const FIELDS = ["agency_name", "phone", "email", "website", "license_number"] as const satisfies readonly BrandingField[];
const LABELS = { agency_name: "Agency name", phone: "Office phone", email: "Office email", license_number: "Agency license number" };
const BODY = { ...TYPE.body, color: COLORS.inkMuted } as const;
const LABEL = { ...TYPE.caption, fontWeight: 500, color: COLORS.ink } as const;
/** Where the color picker starts for an agency that has not chosen one. */
const FIRST_COLOR = "#1f6f5c";

/** On white, because that is where it is printed. */
function LogoPreview({ agency }: { agency: Agency }) {
  if (!agency.logo) return <p style={BODY}>No logo yet. Reports print the agency&apos;s name.</p>;
  return (
    <span className="inline-flex items-center justify-center p-3" style={{ backgroundColor: "#ffffff", borderRadius: "var(--ws-radius)" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a data address */}
      <img src={agency.logo} alt={`Logo of ${agency.agency_name}`} style={{ maxWidth: 220, maxHeight: 66 }} />
    </span>
  );
}

function LogoField({ agency, onStatus }: { agency: Agency; onStatus: (text: string) => void }) {
  const { act, isBusy, problem, setProblem } = useAgencyAction();
  const inputRef = useRef<HTMLInputElement>(null);
  const save = async (file: File) => {
    const read = await readLogo(file);
    if ("problem" in read) setProblem(read.problem);
    else if (await act((api) => api.update({ logo: read.logo }))) onStatus("Logo saved.");
  };
  const remove = async () => {
    if (await act((api) => api.update({ logo: null }))) onStatus("Logo removed.");
  };
  return (
    <div role="group" aria-label="Agency logo" className="flex flex-col gap-3">
      <p style={LABEL}>Logo</p>
      <div className="flex flex-wrap items-center gap-4">
        <LogoPreview agency={agency} />
        <div className="flex flex-wrap items-center gap-3">
          <SecondaryButton size="md" isBusy={isBusy} onClick={() => inputRef.current?.click()}>{isBusy ? "Saving…" : agency.logo ? "Replace logo" : "Add a logo"}</SecondaryButton>
          {agency.logo && !isBusy && <TextAction onClick={() => void remove()}>Remove logo</TextAction>}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label="Logo file"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void save(file);
        }}
      />
      {problem && <p role="alert" style={{ ...TYPE.body, color: COLORS.clay }}>{problem}</p>}
    </div>
  );
}

function ColorField({ color, onChange }: { color: string | null; onChange: (color: string | null) => void }) {
  return (
    <div role="group" aria-label="Brand color" className="flex flex-col gap-1.5">
      <p style={LABEL}>Brand color</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <input type="color" aria-label="Brand color" value={color ?? FIRST_COLOR} onChange={(event) => onChange(event.target.value)} className="ws-input border cursor-pointer" style={{ width: 64, height: 44, padding: 4, backgroundColor: COLORS.canvas, borderColor: COLORS.hairline }} />
        <span style={BODY}>{color === null ? "Not set. Choose one and save." : `${color.toUpperCase()}, the line across the top of every report.`}</span>
        {color !== null && <TextAction onClick={() => onChange(null)}>Use no color</TextAction>}
      </div>
    </div>
  );
}

function OwnerForm({ agency, onStatus }: { agency: Agency; onStatus: (text: string) => void }) {
  const { act, isBusy, problem } = useAgencyAction();
  const [color, setColor] = useState<string | null>(agency.brand_color ?? null);
  return (
    <>
      <LogoField agency={agency} onStatus={onStatus} />
      <ContactFields
        fields={FIELDS}
        labels={LABELS}
        initial={agency}
        required="agency_name"
        submitLabel="Save agency details"
        isBusy={isBusy}
        problem={problem}
        onSave={async (values) => { if (await act((api) => api.update({ ...values, brand_color: color }))) onStatus("Agency details saved."); }}
      >
        <ColorField color={color} onChange={setColor} />
      </ContactFields>
    </>
  );
}

function ReadOnly({ agency }: { agency: Agency }) {
  const lines = FIELDS.flatMap((field) => (agency[field] ? [{ label: LABELS[field as keyof typeof LABELS] ?? "Website", value: agency[field] }] : []));
  return (
    <>
      <LogoPreview agency={agency} />
      <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-4">
        {lines.map((line) => <div key={line.label} className="min-w-0"><dt style={LABEL}>{line.label}</dt><dd className="break-words" style={BODY}>{line.value}</dd></div>)}
      </dl>
      <p style={BODY}>An owner of the agency can change these.</p>
    </>
  );
}

export default function AgencyPart({ state, saved, onStatus }: { state: AgencyState; saved: string | null; onStatus: (text: string) => void }) {
  const { agency, role } = state;
  if (agency === null) return null;
  return (
    <Part id={WORKSPACE_ANCHORS.agencyDetails} title={agency.agency_name} description="What your clients see on every report. A field left blank prints nothing." saved={saved}>
      {role === "owner" ? <OwnerForm agency={agency} onStatus={onStatus} /> : <ReadOnly agency={agency} />}
    </Part>
  );
}
