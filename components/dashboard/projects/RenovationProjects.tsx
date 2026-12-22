"use client";

/**
 * components/dashboard/projects/RenovationProjects.tsx
 *
 * The renovation projects of the home that is open, kept in this browser.
 * The sample property has none: it gets an invitation to open or add a home
 * instead.
 */

import { useEffect, useRef, useState } from "react";
import { localDay } from "../../../lib/followUps";
import {
  PROJECT_LIMITS, PROJECT_STATUS, ROOMS, addProject, canAddProject, changeProject, createProject, projectSpending, removeProject,
  type ProjectStart, type RenovationProject,
} from "../../../lib/renovationProjects";
import type { PanelProps } from "../PremiumDashboard";
import { Card, Notice, SecondaryButton } from "../cards";
import { EmptyState, Skeleton } from "../states";
import { COLORS, SHADOW, SPACE, TYPE } from "../theme";
import { PrimaryButton, SectionHeader, TextAction, formatCurrency } from "../ui";
import { useOpenProperty } from "../workspace/useOpenProperty";
import { useWorkspace } from "../workspace/WorkspaceProvider";
import NewProjectForm from "./NewProjectForm";
import ProjectDetail, { projectName } from "./ProjectDetail";
import { deleteProjectPhotos, newId, useRenovationProjects, type RenovationProjectsState } from "./useRenovationProjects";

const RULE = `1px solid ${COLORS.hairline}`;
const MAX_HOMES_OFFERED = 6;
/** The focus ring goes inside the row, because the list around it cuts off anything past its edge. */
const ROW_FOCUS_OFFSET_PX = -3;

function NoHomeOpen({ onNavigate, onOpen }: Pick<PanelProps, "onNavigate"> & { onOpen: (id: string) => void }) {
  const { records } = useWorkspace();
  if (records.length === 0) {
    return (
      <EmptyState title="Add a home to plan its renovations" action={<PrimaryButton size="sm" onClick={() => onNavigate("properties")}>Add a home</PrimaryButton>}>
        Projects belong to a home of your own, so none are kept for the sample property. Once you add one, you can track budgets, quotes, dates and photos here.
      </EmptyState>
    );
  }
  return (
    <Card title="Open one of your homes" titleId="projects-pick-home" description="Projects belong to a home of your own, so none are kept for the sample property." className="max-w-3xl">
      <ul>
        {records.slice(0, MAX_HOMES_OFFERED).map((record) => (
          <li key={record.id} style={{ borderTop: RULE }}>
            <button type="button" onClick={() => onOpen(record.id)} className="ws-row w-full min-h-[48px] px-2 py-2.5 flex items-center justify-between gap-4 text-left" style={{ outlineOffset: ROW_FOCUS_OFFSET_PX }}>
              <span className="min-w-0 break-words" style={{ ...TYPE.body, fontWeight: 500, color: COLORS.ink }}><span className="sr-only">Open </span>{record.title}</span>
              <span aria-hidden="true" className="shrink-0" style={{ ...TYPE.caption, color: COLORS.accent }}>Open</span>
            </button>
          </li>
        ))}
      </ul>
      {records.length > MAX_HOMES_OFFERED && <div className="mt-3"><TextAction onClick={() => onNavigate("properties")}>See all your homes</TextAction></div>}
    </Card>
  );
}

function spendingLine(project: RenovationProject): string {
  const { actual, budget, projected } = projectSpending(project);
  if (actual !== null) return `${formatCurrency(actual)} spent${budget === null ? "" : ` of ${formatCurrency(budget)}`}`;
  if (projected !== null) return `${formatCurrency(projected)} estimated`;
  return budget === null ? "No costs entered" : `${formatCurrency(budget)} budget`;
}

function ProjectList({ projects, openId, onOpen }: { projects: readonly RenovationProject[]; openId: string | null; onOpen: (id: string) => void }) {
  return (
    <ul aria-label="Projects" className="ws-panel overflow-hidden">
      {projects.map((project, index) => {
        const isOpen = project.id === openId;
        return (
          <li key={project.id} style={index > 0 ? { borderTop: RULE } : undefined}>
            <button
              type="button"
              aria-current={isOpen ? "true" : undefined}
              onClick={() => onOpen(project.id)}
              className="ws-row w-full text-left px-4 md:px-6 py-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1"
              style={{ outlineOffset: ROW_FOCUS_OFFSET_PX, backgroundColor: isOpen ? COLORS.accentSoft : undefined }}
            >
              <span className="min-w-0 break-words" style={{ ...TYPE.body, fontWeight: isOpen ? 600 : 500, color: COLORS.ink }}>
                {projectName(project)}
                {isOpen && <span aria-hidden="true" className="ml-3" style={{ ...TYPE.source, fontWeight: 500, color: COLORS.accent }}>Open below</span>}
              </span>
              <span style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{ROOMS[project.room]} · {PROJECT_STATUS[project.status]} · {spendingLine(project)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const PROBLEM_TEXT = {
  blocked: "This browser is blocking storage, so projects here last only until you close or reload this page.",
  damaged: "Some saved project data could not be read and is not shown. Your next change replaces it.",
  refused: "Not saved: this browser's storage is full or blocked. Your changes stay only until you close or reload this page.",
} as const;

/** Stays in sight while the user works down a long project. The phone tab bar is below it. */
function SaveStatus({ saveState }: Pick<RenovationProjectsState, "saveState">) {
  const box = { ...TYPE.caption, color: COLORS.inkMuted, backgroundColor: COLORS.raised, border: RULE, borderRadius: "var(--ws-radius)", boxShadow: SHADOW.popover } as const;
  return (
    <div className="no-print sticky bottom-20 lg:bottom-4 z-10 pointer-events-none flex">
      <p role="status">{saveState === "saved" && <span className="ws-fade inline-block px-3 py-1.5" style={box}>Saved in this browser.</span>}</p>
      {saveState === "refused" && <p role="alert" className="px-3 py-1.5" style={{ ...box, color: COLORS.clay }}>{PROBLEM_TEXT.refused}</p>}
    </div>
  );
}

type Mode = { kind: "open"; id: string | null; /** Goes up each time the user opens one, the open one included; 0 leaves the keyboard alone. */ openCount: number } | { kind: "new" };

function ProjectsWorkspace({ propertyId, onNavigate }: { propertyId: string; onNavigate: PanelProps["onNavigate"] }) {
  const { projects, isLoaded, problem, saveState, update, hasProject } = useRenovationProjects(propertyId);
  const [mode, setMode] = useState<Mode>({ kind: "open", id: null, openCount: 0 });
  const openProject = (id: string) => setMode((current) => ({ kind: "open", id, openCount: (current.kind === "open" ? current.openCount : 0) + 1 }));
  const [notice, setNotice] = useState<{ text: string; isProblem: boolean } | null>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const [topFocusCount, setTopFocusCount] = useState(0);

  // The form or project that held the keyboard has just gone.
  useEffect(() => {
    if (topFocusCount > 0) topRef.current?.focus();
  }, [topFocusCount]);

  if (!isLoaded) return <Skeleton label="Loading your projects" />;

  const today = localDay(new Date());
  const isCreating = mode.kind === "new" || projects.length === 0;
  const open = mode.kind === "open" ? projects.find((project) => project.id === mode.id) ?? projects[0] ?? null : null;
  // A change that was saved replaced the damaged data; one that was refused is reported by SaveStatus.
  const storageProblem = problem === null || saveState !== null ? null : PROBLEM_TEXT[problem];

  const create = (start: ProjectStart) => {
    const project = createProject(start, { id: newId(), now: new Date() });
    update((current) => addProject(current, project));
    setNotice(null);
    openProject(project.id);
  };
  const remove = async (project: RenovationProject) => {
    const name = projectName(project);
    update((current) => removeProject(current, project.id));
    setMode({ kind: "open", id: null, openCount: 0 });
    setTopFocusCount((count) => count + 1);
    const arePhotosGone = await deleteProjectPhotos(propertyId, project.id);
    setNotice(arePhotosGone ? { text: `${name} was deleted.`, isProblem: false } : { text: `${name} was deleted, but this browser did not confirm that its photos were. Any left are removed when you remove the home.`, isProblem: true });
  };

  return (
    <div className={SPACE.block}>
      <div ref={topRef} tabIndex={-1} role="group" aria-label="Your projects" className="outline-none">
        {storageProblem && <Notice tone="negative" role="alert" className="mb-4">{storageProblem}</Notice>}
        {notice?.isProblem && <Notice tone="negative" role="alert" className="mb-4">{notice.text}</Notice>}
        <p role="status" className={notice && !notice.isProblem ? "mb-4" : ""} style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{notice && !notice.isProblem ? notice.text : ""}</p>
        {projects.length > 0 && <ProjectList projects={projects} openId={open?.id ?? null} onOpen={(id) => { setNotice(null); openProject(id); }} />}
        {!isCreating && (
          <div className="mt-3">
            {canAddProject(projects)
              ? <SecondaryButton onClick={() => { setNotice(null); setMode({ kind: "new" }); }}>Start another project</SecondaryButton>
              : <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>A home holds up to {PROJECT_LIMITS.projects} projects. Delete one to start another.</p>}
          </div>
        )}
      </div>
      {isCreating && (
        <NewProjectForm
          propertyId={propertyId}
          today={today}
          shouldFocus={mode.kind === "new"}
          onCreate={create}
          onCancel={projects.length > 0 ? () => { setMode({ kind: "open", id: null, openCount: 0 }); setTopFocusCount((count) => count + 1); } : undefined}
        />
      )}
      {open && (
        <ProjectDetail
          key={open.id}
          propertyId={propertyId}
          project={open}
          today={today}
          openCount={mode.kind === "open" ? mode.openCount : 0}
          hasProject={hasProject}
          onChange={(change) => { setNotice(null); update((current) => changeProject(current, open.id, change, new Date())); }}
          onNavigate={onNavigate}
          onDelete={() => void remove(open)}
        />
      )}
      <SaveStatus saveState={saveState} />
    </div>
  );
}

export default function RenovationProjects({ onNavigate }: PanelProps) {
  const { id, title } = useOpenProperty();
  const { openRecord } = useWorkspace();
  const rootRef = useRef<HTMLDivElement>(null);
  const isOpening = useRef(false);

  // Opening a home from the list here removes the list, and the keyboard's place with it.
  useEffect(() => {
    if (id === null || !isOpening.current) return;
    isOpening.current = false;
    rootRef.current?.focus();
  }, [id]);
  const openHome = (homeId: string) => {
    isOpening.current = true;
    openRecord(homeId);
  };

  return (
    <div ref={rootRef} tabIndex={-1} role="group" aria-label="Renovation projects" className={`outline-none ${SPACE.view}`}>
      <SectionHeader
        level="view"
        className=""
        eyebrow={id !== null ? title ?? undefined : undefined}
        title="Renovation projects"
        description="Track the budget, quotes, dates and photos of each project. Everything here is what you enter, kept in this browser."
      />
      {/* Keyed by home: nothing typed for one can end up in another. */}
      {id === null ? <NoHomeOpen onNavigate={onNavigate} onOpen={openHome} /> : <ProjectsWorkspace key={id} propertyId={id} onNavigate={onNavigate} />}
    </div>
  );
}
