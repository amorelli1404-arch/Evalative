"use client";

/**
 * components/dashboard/projects/ProjectDetail.tsx
 *
 * Everything about one renovation project. Each part changes the project
 * through the one onChange it is given, which saves it.
 */

import { useEffect, useRef } from "react";
import { PROJECT_LIMITS, PROJECT_STATUS, PROJECT_STATUS_KEYS, ROOMS, ROOM_KEYS, isKitchenProject, type ProjectChange, type RenovationProject } from "../../../lib/renovationProjects";
import { formatMoment } from "../../../lib/sourceMeta";
import type { PanelProps } from "../PremiumDashboard";
import { Card } from "../cards";
import { Reveal } from "../motion";
import { COLORS, SPACE, TYPE } from "../theme";
import { PrimaryButton, SectionHeader } from "../ui";
import ProjectPhotos from "./ProjectPhotos";
import ProjectQuotes from "./ProjectQuotes";
import ProjectSpending from "./ProjectSpending";
import ProjectTimeline from "./ProjectTimeline";
import ProjectValue from "./ProjectValue";
import { RemoveAction, SelectField, TextArea, TextField } from "./fields";

export interface ProjectSectionProps {
  project: RenovationProject;
  /** The user's calendar day, YYYY-MM-DD. */
  today: string;
  onChange: (change: ProjectChange) => void;
  onNavigate: PanelProps["onNavigate"];
}

export const projectName = (project: Pick<RenovationProject, "name">): string => project.name.trim() || "Untitled project";

const ROOM_OPTIONS = ROOM_KEYS.map((value) => ({ value, label: ROOMS[value] }));
const STATUS_OPTIONS = PROJECT_STATUS_KEYS.map((value) => ({ value, label: PROJECT_STATUS[value] }));

function KitchenLink({ onNavigate }: Pick<ProjectSectionProps, "onNavigate">) {
  return (
    <Card isEmphasised>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="min-w-0 flex-1 basis-72 max-w-2xl" style={{ ...TYPE.body, color: COLORS.ink }}>
          Write a report to hand to contractors in the kitchen view. It uses this home&apos;s kitchen estimate, not the figures on this page.
        </p>
        <PrimaryButton size="sm" onClick={() => onNavigate("kitchen")}>Open the contractor report</PrimaryButton>
      </div>
    </Card>
  );
}

function ProjectBasics({ project, onChange }: Pick<ProjectSectionProps, "project" | "onChange">) {
  return (
    <Card title="Details" titleId="project-details">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="sm:col-span-2"><TextField label="Project name" value={project.name} maxLength={PROJECT_LIMITS.name} onChange={(name) => onChange({ name })} /></div>
        <SelectField label="Room" value={project.room} options={ROOM_OPTIONS} onChange={(room) => onChange({ room })} />
        <SelectField label="Status" value={project.status} options={STATUS_OPTIONS} onChange={(status) => onChange({ status })} />
        <div className="sm:col-span-2"><TextArea label="Style" value={project.style} maxLength={PROJECT_LIMITS.shortNote} placeholder="Colors and looks you want" onChange={(style) => onChange({ style })} /></div>
        <div className="sm:col-span-2"><TextArea label="Materials" value={project.materials} maxLength={PROJECT_LIMITS.shortNote} placeholder="Finishes, brands, model numbers" onChange={(materials) => onChange({ materials })} /></div>
      </div>
    </Card>
  );
}

interface ProjectDetailProps extends ProjectSectionProps {
  propertyId: string;
  /** The title takes the keyboard each time this goes up. */
  openCount: number;
  hasProject: (projectId: string) => boolean;
  onDelete: () => void;
}

export default function ProjectDetail({ propertyId, openCount, hasProject, onDelete, ...section }: ProjectDetailProps) {
  const { project, onChange, onNavigate } = section;
  const name = projectName(project);
  const titleRef = useRef<HTMLDivElement>(null);
  const changedOn = formatMoment(project.updatedAt);

  // Only on opening: other renders must not take the keyboard away.
  useEffect(() => {
    if (openCount > 0) titleRef.current?.focus();
  }, [openCount]);

  return (
    <article aria-label={name} className={`ws-fade ${SPACE.stack}`}>
      <div ref={titleRef} tabIndex={-1} className="outline-none">
        <SectionHeader
          className=""
          eyebrow={`${ROOMS[project.room]} · ${PROJECT_STATUS[project.status]}`}
          title={name}
          description={changedOn ? `Last changed ${changedOn}.` : undefined}
        />
      </div>
      {isKitchenProject(project) && <KitchenLink onNavigate={onNavigate} />}
      <ProjectBasics project={project} onChange={onChange} />
      <Reveal><ProjectSpending {...section} /></Reveal>
      <Reveal><ProjectQuotes {...section} /></Reveal>
      <Reveal><ProjectTimeline {...section} /></Reveal>
      <Reveal>
        <div className="grid lg:grid-cols-2 gap-4 items-start">
          <ProjectPhotos propertyId={propertyId} projectId={project.id} projectName={name} hasProject={hasProject} />
          <ProjectValue {...section} />
        </div>
      </Reveal>
      <Reveal>
        <Card title="Notes" titleId="project-notes">
          <TextArea label="Anything else to remember" value={project.notes} maxLength={PROJECT_LIMITS.notes} rows={4} onChange={(notes) => onChange({ notes })} />
        </Card>
      </Reveal>
      <div className="no-print">
        <RemoveAction label="Delete project" what={name} consequence="Its costs, quotes, dates, notes and photos are deleted from this browser. This cannot be undone." onRemove={onDelete} />
      </div>
    </article>
  );
}
