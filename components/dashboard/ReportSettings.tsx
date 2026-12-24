"use client";

/**
 * components/dashboard/ReportSettings.tsx
 *
 * The column beside the property report: print it, see how much of it will
 * print, and shape it. The settings are folded into groups with one open at
 * a time, so the column stays shorter than the screen it sits on.
 */

import { useEffect, useId, useState, type ReactNode } from "react";
import type { PersonalisedReport } from "../../lib/reportPersonalisation";
import type { SavedPropertyReport } from "../../lib/reportVersions";
import ReportGallery from "./ReportGallery";
import ReportPersonalisationForm, { type ReportClient } from "./ReportPersonalisationForm";
import ReportSectionsForm, { sectionCount } from "./ReportSectionsForm";
import { Collapse } from "./motion";
import styles from "./reportStudio.module.css";
import { COLORS, TYPE } from "./theme";
import { PrimaryButton, SourceNote, TextAction } from "./ui";
import type { ReportKitchen } from "../../lib/reportKitchen";
import type { ReportLayoutState } from "./useReportLayout";
import type { ReportPersonalisationState } from "./useReportPersonalisation";
import PhotoButton from "./workspace/PhotoButton";
import { Icon } from "./workspace/icons";
import type { PropertyGallery } from "./workspace/usePropertyGallery";
import type { PropertyPhoto } from "./workspace/usePropertyPhoto";

const RULE = `1px solid ${COLORS.hairline}`;
/** Where reportStudio.module.css sets the column beside the report. */
const WIDE_SCREEN = "(min-width: 1280px)";

type GroupKey = "sections" | "photos" | "details" | "versions";

interface GroupProps {
  title: string;
  /** What is set in the group now, readable while it is closed. */
  hint?: string;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
}

function Group({ title, hint, isOpen, onToggle, children }: GroupProps) {
  const id = useId();
  return (
    <section style={{ borderTop: RULE }}>
      <h3>
        <button type="button" aria-expanded={isOpen} aria-controls={id} onClick={onToggle} className={styles.groupButton}>
          <span className={styles.chevron} aria-hidden="true"><Icon name="chevron" size={16} /></span>
          <span className="flex-1 min-w-0" style={{ ...TYPE.body, fontWeight: 600, color: COLORS.ink }}>{title}</span>
          {hint && <span style={{ ...TYPE.source, color: COLORS.inkMuted }}>{hint}</span>}
        </button>
      </h3>
      <Collapse isOpen={isOpen} id={id} className={styles.groupBody}><div className="pb-5">{children}</div></Collapse>
    </section>
  );
}

function Lead({ children }: { children: ReactNode }) {
  return <p className="mb-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{children}</p>;
}

/** "Also prints: the kitchen plan, 3 photos and your notes." Null when only the sections print. */
function extrasLine(report: PersonalisedReport, kitchen: ReportKitchen | null, photoCount: number): string | null {
  const extras = [
    ...(kitchen ? ["the kitchen plan"] : []),
    ...(photoCount > 0 ? [photoCount === 1 ? "1 photo" : `${photoCount} photos`] : []),
    ...(report.personalisation.preparedFor ? ["your client's name"] : []),
    ...(report.personalisation.preparedBy.length > 0 ? ["your details"] : []),
    ...(report.personalisation.notes.length > 0 ? ["your notes"] : []),
  ];
  if (extras.length === 0) return null;
  const last = extras[extras.length - 1];
  return `Also prints ${extras.length === 1 ? last : `${extras.slice(0, -1).join(", ")} and ${last}`}.`;
}

function detailsHint(report: PersonalisedReport): string {
  const hasDetails = report.personalisation.preparedBy.length > 0;
  const hasNotes = report.personalisation.notes.length > 0;
  if (hasDetails && hasNotes) return "Details and notes";
  if (hasDetails) return "Details added";
  return hasNotes ? "Notes added" : "Optional";
}

interface PrintCardProps extends Pick<ReportSettingsProps, "report" | "layoutState" | "kitchen" | "viewed" | "onPrint" | "isPrinting" | "isLoadingEvidence" | "sampleNotice"> {
  photoCount: number;
}

function PrintCard({ report, layoutState, kitchen, photoCount, viewed, onPrint, isPrinting, isLoadingEvidence, sampleNotice }: PrintCardProps) {
  const extras = extrasLine(report, kitchen, photoCount);
  return (
    <div className="pb-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-3">
        <h2 style={{ ...TYPE.subTitle, color: COLORS.ink }}>Property report</h2>
        <p aria-live="polite" className="tabular-nums" style={{ ...TYPE.caption, fontWeight: 600, color: COLORS.ink }}>{sectionCount(viewed?.layout ?? layoutState.layout)}</p>
      </div>
      <div className="grid"><PrimaryButton onClick={onPrint} disabled={isPrinting}>{viewed ? `Print version ${viewed.version}` : "Print or save as PDF"}</PrimaryButton></div>
      <div className="mt-3">
        <SourceNote>
          Opens your browser&apos;s print dialog. Choose &quot;Save as PDF&quot; as the destination to keep a file. {viewed ? "The settings below shape the current report, not this saved copy." : `${extras ? `${extras} ` : ""}${sampleNotice}`}
        </SourceNote>
      </div>
      {isLoadingEvidence && !viewed && (
        <p role="status" className="mt-2" style={{ ...TYPE.source, color: COLORS.ochre }}>Live data is still loading. Until it arrives, the report says it is not available.</p>
      )}
    </div>
  );
}

function PhotoSettings({ photo, gallery, title }: Pick<ReportSettingsProps, "photo" | "gallery"> & { title: string }) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{photo.url ? "Your photo is on page one." : "Add a photo of the property for page one."}</p>
        <PhotoButton photo={photo} title={title} />
      </div>
      <ReportGallery gallery={gallery} />
    </>
  );
}

export interface ReportSettingsProps {
  report: PersonalisedReport;
  layoutState: ReportLayoutState;
  /** The kitchen plan that will print, or null. */
  kitchen: ReportKitchen | null;
  /** The kitchen plan there is to add, printed or not. */
  plannedKitchen: ReportKitchen | null;
  personalisation: ReportPersonalisationState;
  /** The client the open home is filed under, or null. */
  client: ReportClient | null;
  photo: PropertyPhoto;
  gallery: PropertyGallery;
  /** The home the report is about; null for the sample property, which has no photos or saved versions. */
  home: { title: string } | null;
  /** The saved copy on screen, or null for the report as it stands. */
  viewed: SavedPropertyReport | null;
  /** The list of saved versions. */
  versions: ReactNode;
  onPrint: () => void;
  isPrinting: boolean;
  isLoadingEvidence: boolean;
  sampleNotice: string;
  onOpenKitchen: () => void;
  onOpenProperties: () => void;
}

export default function ReportSettings(props: ReportSettingsProps) {
  const { report, layoutState, plannedKitchen, personalisation, client, photo, gallery, home, versions, onOpenKitchen, onOpenProperties } = props;
  const [openGroup, setOpenGroup] = useState<GroupKey | null>(null);
  // Stacked above the report on a narrow screen, an open list would push the report out of sight.
  useEffect(() => {
    if (window.matchMedia(WIDE_SCREEN).matches) setOpenGroup("sections");
  }, []);
  const groupProps = (key: GroupKey) => ({ isOpen: openGroup === key, onToggle: () => setOpenGroup((open) => (open === key ? null : key)) });
  const photoCount = gallery.photos.length + (photo.url ? 1 : 0);
  const noteCount = Object.values(layoutState.layout.sectionNotes).filter((note) => note?.trim()).length;

  return (
    <aside aria-label="Report settings" className={`ws-panel no-print px-4 pt-4 md:px-5 md:pt-5 ${styles.settings}`}>
      <PrintCard {...props} photoCount={photoCount} />
      <div className={styles.groups}>
        <Group title="Sections" hint={noteCount > 0 ? `${noteCount} with a note` : undefined} {...groupProps("sections")}>
          <ReportSectionsForm state={layoutState} kitchen={plannedKitchen} onOpenKitchen={onOpenKitchen} />
        </Group>
        <Group title="Your details and notes" hint={detailsHint(report)} {...groupProps("details")}>
          <Lead>Put your name or agency on the property report, and add your own notes. Anything left empty is simply not printed.</Lead>
          <ReportPersonalisationForm state={personalisation} client={client} />
        </Group>
        {home ? (
          <>
            <Group title="Photos" hint={photoCount > 0 ? `${photoCount} added` : "Optional"} {...groupProps("photos")}>
              <PhotoSettings photo={photo} gallery={gallery} title={home.title} />
            </Group>
            <Group title="Saved versions" {...groupProps("versions")}>
              <Lead>Keep a copy of the report as it stands, to compare or print again after your figures change.</Lead>
              {versions}
            </Group>
          </>
        ) : (
          <Group title="Photos and saved versions" {...groupProps("photos")}>
            <Lead>Photos and saved versions belong to a property of your own. The sample property has neither.</Lead>
            <TextAction onClick={onOpenProperties}>Open or add a property</TextAction>
          </Group>
        )}
      </div>
    </aside>
  );
}
