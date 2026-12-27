"use client";

/**
 * components/dashboard/UpdatesPanel.tsx
 *
 * What has changed, in one dated list: the notifications the backend sent
 * (useNotificationsSource) and the changes and saved work this browser knows
 * about (home/useIntelligenceFeed.ts). There is no sample list. Without a
 * signed-in account or a property the panel is not shown at all. When the
 * notifications cannot be read it says so and still lists the rest.
 * Each row opens to say why the change matters and where it comes from.
 * Marking a notification read shows at once and is undone, with a short
 * note, if the server refuses.
 */

import { AnimatePresence, motion } from "framer-motion";
import { useId, useRef, useState, type ReactNode } from "react";
import { isNotSwitchedOn } from "../../lib/accountAccess";
import type { Notification } from "../../lib/api/client";
import { formatSignedPercent } from "../../lib/chartScale";
import { orderUpdates, whyNotificationMatters, type FeedItem, type FeedKind } from "../../lib/intelligenceFeed";
import { formatMonthLabel } from "../../lib/marketHistory";
import { formatAsOf, formatMoment } from "../../lib/sourceMeta";
import { Card } from "./cards";
import { useIntelligenceFeed } from "./home/useIntelligenceFeed";
import { EASE_EDITORIAL, seconds } from "./motion";
import type { TabKey } from "./PremiumDashboard";
import { EmptyState, Skeleton, StatusDot, UnavailableState } from "./states";
import { COLORS, MOTION, TYPE } from "./theme";
import { SourceNote, TextAction } from "./ui";
import { useNotificationsSource } from "./usePropertyData";
import { useWorkspace } from "./workspace/WorkspaceProvider";

export const UPDATES_ANCHOR = "updates";
const LIST_ID = "updates-list";
const SHOWN = 5;
const NO_NOTIFICATIONS: Notification[] = [];

const NOTIFICATION_KIND: Record<Notification["kind"], { label: string; view: TabKey; actionLabel: string }> = {
  price_change: { label: "Value", view: "valuation", actionLabel: "See the valuation" },
  rent_change: { label: "Rent", view: "rent_trend", actionLabel: "See rent over time" },
  mortgage_rate: { label: "Mortgage rate", view: "alerts", actionLabel: "Review alerts" },
};

const FEED_LABEL: Record<FeedKind, string> = {
  value: "Value",
  rent: "Rent",
  market: "Market",
  scenario: "Scenario",
  renovation: "Renovation",
  report: "Report",
};

function changeColor(item: Notification): string {
  if (item.change_pct === null || item.change_pct === 0) return COLORS.inkMuted;
  // A falling mortgage rate is good news; a falling value or rent is not.
  const isGood = item.kind === "mortgage_rate" ? item.change_pct < 0 : item.change_pct > 0;
  return isGood ? COLORS.moss : COLORS.clay;
}

/** Marking one read removes its button; the row keeps the keyboard's place. */
function keepFocusInRow() {
  document.activeElement?.closest<HTMLElement>("li")?.focus({ preventScroll: true });
}

interface UpdateRowProps {
  kind: string;
  propertyTitle: string | null;
  title: ReactNode;
  detail: string;
  whyItMatters: string;
  source: string;
  date: string;
  isUnread?: boolean;
  actions: ReactNode;
}

function UpdateRow({ kind, propertyTitle, title, detail, whyItMatters, source, date, isUnread = false, actions }: UpdateRowProps) {
  const [isOpen, setIsOpen] = useState(false);
  const moreId = useId();
  return (
    <motion.li
      layout
      tabIndex={-1}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: seconds(MOTION.slowMs), ease: EASE_EDITORIAL }}
      className="py-3 flex gap-3"
      style={{ borderTop: `1px solid ${COLORS.hairline}` }}
    >
      <span className="pt-1.5 shrink-0" aria-hidden="true">
        <StatusDot color={isUnread ? COLORS.accent : COLORS.lineStrong} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="min-w-0 flex flex-wrap items-baseline gap-x-2">
            <span style={{ ...TYPE.eyebrow, color: COLORS.inkMuted }}>
              {kind}
              {isUnread && <span className="sr-only"> (new)</span>}
            </span>
            {propertyTitle && <span className="min-w-0 break-words" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{propertyTitle}</span>}
          </span>
          <span style={{ ...TYPE.source, color: COLORS.inkMuted }}>{date}</span>
        </div>
        <p className="mt-1 break-words" style={{ ...TYPE.body, fontWeight: isUnread ? 600 : 500, color: COLORS.ink }}>{title}</p>
        <p style={{ ...TYPE.caption, color: COLORS.inkMuted }}>{detail}</p>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-5 gap-y-2">
          {actions}
          <button type="button" aria-expanded={isOpen} aria-controls={moreId} onClick={() => setIsOpen(!isOpen)} className="ws-link" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>
            Why it matters<span className="sr-only">: {title}</span>
          </button>
        </div>
        {/* Always in the page, so aria-controls has a target. */}
        <div id={moreId} hidden={!isOpen}>
          {isOpen && (
            <div className="ws-enter mt-2 p-3" style={{ backgroundColor: COLORS.inset, borderRadius: "var(--ws-radius)" }}>
              <p style={{ ...TYPE.caption, color: COLORS.ink }}>{whyItMatters}</p>
              <p className="mt-1.5" style={{ ...TYPE.source, color: COLORS.inkMuted }}>Source: {source}</p>
            </div>
          )}
        </div>
      </div>
    </motion.li>
  );
}

/** Whose property it is, beside its address. */
const withClient = (title: string, client: string | null | undefined): string => (client ? `${title} · ${client}` : title);

function feedDate(item: FeedItem): string {
  // Market figures are monthly, so a day would claim more than is known.
  const date = item.kind === "market" && item.asOf ? formatMonthLabel(item.asOf) : formatAsOf(item.asOf);
  return date ?? "Date not recorded";
}

interface UpdatesPanelProps {
  /** Opens a view, for a property when one is given. Null keeps whichever property is open. */
  onOpen: (propertyId: string | null, view: TabKey) => void;
}

export default function UpdatesPanel({ onOpen }: UpdatesPanelProps) {
  const updates = useNotificationsSource({ limit: 20 });
  const { records } = useWorkspace();
  const notifications = updates.data?.notifications ?? NO_NOTIFICATIONS;
  const feed = useIntelligenceFeed(notifications);
  const [message, setMessage] = useState<{ text: string; isProblem: boolean } | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const isUnavailable = Boolean(updates.error);
  // A retry after a failure also counts as loading; the note about the failure stays up meanwhile.
  const isWaiting = updates.isLoading && !isUnavailable;
  // Signed out with no property saved to report on: no panel at all.
  if (updates.source === "none" && !isWaiting && !isUnavailable && records.length === 0) return null;

  const list = orderUpdates(notifications, feed.items);
  const shown = isExpanded ? list : list.slice(0, SHOWN);
  const unread = updates.data?.unread_count ?? 0;

  const run = (action: () => Promise<void>, done: string) => {
    setMessage(null);
    action().then(
      () => setMessage({ text: done, isProblem: false }),
      () => setMessage({ text: "That could not be saved. Nothing was changed. Try again in a moment.", isProblem: true }),
    );
  };
  const markRead = (item: Notification) => {
    keepFocusInRow();
    run(() => updates.markRead(item.id), "Marked as read.");
  };
  const markAllRead = () => {
    // This button goes away too.
    panelRef.current?.focus({ preventScroll: true });
    run(updates.markAllRead, "All marked as read.");
  };

  const notificationRow = (item: Notification, key: string) => {
    const kind = NOTIFICATION_KIND[item.kind];
    const property = item.property_id === null ? undefined : records.find((record) => record.id === item.property_id);
    // A property since removed has nothing to open. A rate change belongs to none.
    const canOpen = property !== undefined || item.kind === "mortgage_rate";
    const isUnread = item.read_at === null;
    return (
      <UpdateRow
        key={key}
        kind={kind.label}
        propertyTitle={property ? withClient(property.title, property.client) : null}
        title={<>
          {item.title}
          {item.change_pct !== null && <span className="ml-2" style={{ ...TYPE.figure, fontSize: "14px", color: changeColor(item) }}>{formatSignedPercent(item.change_pct)}</span>}
        </>}
        detail={item.body}
        whyItMatters={whyNotificationMatters(item.kind)}
        source="An alert you set, sent by the server"
        date={formatMoment(item.created_at) ?? "Date not recorded"}
        isUnread={isUnread}
        actions={(canOpen || isUnread) && <>
          {canOpen && <TextAction onClick={() => onOpen(property?.id ?? null, kind.view)}>{kind.actionLabel}<span className="sr-only">: {item.title}</span></TextAction>}
          {isUnread && <TextAction onClick={() => markRead(item)}>Mark read<span className="sr-only">: {item.title}</span></TextAction>}
        </>}
      />
    );
  };

  const feedRow = (item: FeedItem, key: string) => (
    <UpdateRow
      key={key}
      kind={FEED_LABEL[item.kind]}
      propertyTitle={withClient(item.propertyTitle, records.find((record) => record.id === item.propertyId)?.client)}
      title={item.title}
      detail={item.detail}
      whyItMatters={item.whyItMatters}
      source={item.source}
      date={feedDate(item)}
      actions={<TextAction onClick={() => onOpen(item.propertyId, item.view)}>{item.actionLabel}<span className="sr-only">: {item.title}, {item.propertyTitle}</span></TextAction>}
    />
  );

  const isListPending = list.length === 0 && (isWaiting || !feed.isReady);
  return (
    <div ref={panelRef} id={UPDATES_ANCHOR} tabIndex={-1} className="ws-anchor">
    <Card
      titleId="updates-title"
      title={unread > 0 ? <>Updates <span className="ml-1.5" style={{ ...TYPE.caption, color: COLORS.accent }}>{unread} new</span></> : "Updates"}
      action={unread > 0 ? <TextAction onClick={markAllRead}>Mark all read</TextAction> : undefined}
    >
      {isUnavailable && (
        <div className="mb-4">
          <UnavailableState what="The alerts">
            {isNotSwitchedOn(updates.error) ? "Alerts watch properties saved to your account." : "Alerts from the server could not be read right now."}{" "}
            {list.length > 0 ? "What this browser remembers is listed below." : "Nothing is shown in their place."}
          </UnavailableState>
        </div>
      )}
      {isListPending && <Skeleton label="Loading the updates" variant="rows" rows={3} />}
      {list.length === 0 && !isListPending && !isUnavailable && (
        <EmptyState title="Nothing has changed yet">
          Values, rents and local asking prices are compared with earlier updates when you open the workspace. Scenarios, renovation plans and reports you save appear here too.
        </EmptyState>
      )}
      {list.length > 0 && (
        <>
          {isWaiting && <p role="status" className="mb-3" style={{ ...TYPE.caption, color: COLORS.inkMuted }}>Loading the alerts…</p>}
          <ul id={LIST_ID}>
            <AnimatePresence initial={false}>
              {shown.map((entry) => (entry.type === "notification" ? notificationRow(entry.notification, entry.key) : feedRow(entry.item, entry.key)))}
            </AnimatePresence>
          </ul>
          {list.length > SHOWN && (
            <button type="button" aria-expanded={isExpanded} aria-controls={LIST_ID} onClick={() => setIsExpanded(!isExpanded)} className="ws-link mt-3 text-sm" style={{ ...TYPE.caption, color: COLORS.ink }}>
              {isExpanded ? `Show the first ${SHOWN}` : `Show all ${list.length}`}
            </button>
          )}
          <div className="mt-3">
            <SourceNote>From the last update and from what this browser remembers. Rent and market items cover the open property only.</SourceNote>
          </div>
        </>
      )}
      <p role="status" className="sr-only">{message && !message.isProblem ? message.text : ""}</p>
      {message?.isProblem && <p role="alert" className="mt-3" style={{ ...TYPE.caption, color: COLORS.clay }}>{message.text}</p>}
    </Card>
    </div>
  );
}
