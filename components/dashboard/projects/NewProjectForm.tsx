"use client";

/**
 * components/dashboard/projects/NewProjectForm.tsx
 *
 * Starts a project, empty or from figures this home already has: its saved
 * kitchen estimate, or a project checked in its renovation plan.
 */

import { useState, type FormEvent } from "react";
import { PROJECT_LIMITS, ROOMS, ROOM_KEYS, startOptions, type ProjectStart, type RoomKey, type StartOption } from "../../../lib/renovationProjects";
import { COLORS, TYPE } from "../theme";
import { PrimaryButton, SectionHeader, TextAction } from "../ui";
import { factStore } from "../usePropertyFacts";
import { SelectField, TextField } from "./fields";

const BLANK = "blank";
const ROOM_OPTIONS = ROOM_KEYS.map((value) => ({ value, label: ROOMS[value] }));

function StartChoice({ value, label, detail, isChosen, onChoose }: { value: string; label: string; detail: string; isChosen: boolean; onChoose: () => void }) {
  return (
    <label className="flex items-start gap-3 py-3 cursor-pointer" style={{ borderBottom: `1px solid ${COLORS.hairline}` }}>
      <input type="radio" name="project-start" value={value} checked={isChosen} onChange={onChoose} className="mt-1" style={{ accentColor: COLORS.accent }} />
      <span className="min-w-0">
        <span className="block" style={{ ...TYPE.body, color: COLORS.ink }}>{label}</span>
        <span className="block" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{detail}</span>
      </span>
    </label>
  );
}

interface NewProjectFormProps {
  propertyId: string;
  today: string;
  onCreate: (start: ProjectStart) => void;
  /** Left out when there is no project to go back to. */
  onCancel?: () => void;
  /** Moves the keyboard to the first field: the form was just asked for. */
  shouldFocus: boolean;
}

export default function NewProjectForm({ propertyId, today, onCreate, onCancel, shouldFocus }: NewProjectFormProps) {
  // Shown only after the browser's storage has been read, so it can be read here as well.
  const [options] = useState<StartOption[]>(() => startOptions(factStore, propertyId, today));
  const [startKey, setStartKey] = useState(BLANK);
  const [name, setName] = useState("");
  const [isNameOwn, setIsNameOwn] = useState(false);
  const [room, setRoom] = useState<RoomKey>("other");
  const [problem, setProblem] = useState<string | null>(null);

  const choose = (key: string) => {
    const start = options.find((option) => option.key === key)?.start;
    setStartKey(key);
    setRoom(start?.room ?? "other");
    // A name the user typed is theirs to keep.
    if (!isNameOwn) setName(start?.name ?? "");
    setProblem(null);
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (name.trim() === "") {
      setProblem("Give the project a name.");
      return;
    }
    onCreate({ ...options.find((option) => option.key === startKey)?.start, name, room });
  };

  return (
    <form onSubmit={submit} noValidate className="ws-fade max-w-2xl">
      <SectionHeader level="sub" title="New project" description="You can change everything later." />
      {options.length > 0 && (
        <fieldset className="mb-6">
          <legend className="mb-1" style={{ ...TYPE.fieldLabel, color: COLORS.inkMuted }}>Start from</legend>
          <StartChoice value={BLANK} label="An empty project" detail="Nothing is filled in." isChosen={startKey === BLANK} onChoose={() => choose(BLANK)} />
          {options.map((option) => <StartChoice key={option.key} value={option.key} label={option.label} detail={option.detail} isChosen={startKey === option.key} onChoose={() => choose(option.key)} />)}
        </fieldset>
      )}
      <div className="grid sm:grid-cols-2 gap-4">
        <TextField label="Project name" value={name} maxLength={PROJECT_LIMITS.name} placeholder="Hall bathroom" autoFocus={shouldFocus} problem={problem} onChange={(value) => { setName(value); setIsNameOwn(value.trim() !== ""); setProblem(null); }} />
        <SelectField label="Room" value={room} options={ROOM_OPTIONS} onChange={setRoom} />
      </div>
      <div className="mt-5 flex items-center gap-6">
        <PrimaryButton type="submit">Create project</PrimaryButton>
        {onCancel && <TextAction onClick={onCancel}>Cancel</TextAction>}
      </div>
    </form>
  );
}
