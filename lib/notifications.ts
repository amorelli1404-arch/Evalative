/**
 * lib/notifications.ts
 *
 * What each kind of notification is called and opens, and what the list
 * looks like the moment the user marks something read, before the server has
 * answered. Pure, so the hook that uses these (lib/api/hooks.ts's
 * useNotifications) can show the change at once and the rules are tested
 * without a browser.
 */

import type { Notification, NotificationList } from "./api/client";
import { isWorkspaceViewKey, viewOf, type WorkspaceViewKey } from "./workspaceNav";

interface NotificationKind {
  /** Above a row of the list. */
  label: string;
  /** In the settings. */
  setting: string;
  /** The part of the dashboard it is about, where that is closer than the view the server names. */
  view: WorkspaceViewKey;
  actionLabel: string;
  /** Opens nothing once its property is gone. */
  isAboutProperty: boolean;
}

/** The kinds this page knows. The server may send others. */
const KINDS: Readonly<Record<string, NotificationKind | undefined>> = {
  price_change: { label: "Value", setting: "A property's value changes", view: "valuation", actionLabel: "See the valuation", isAboutProperty: true },
  rent_change: { label: "Rent", setting: "A property's rent estimate changes", view: "rent_trend", actionLabel: "See rent over time", isAboutProperty: true },
  mortgage_rate: { label: "Mortgage rate", setting: "The mortgage rate reaches your target", view: "alerts", actionLabel: "Review alerts", isAboutProperty: false },
  member_joined: { label: "Team", setting: "Someone joins your agency (owners only)", view: "team", actionLabel: "See your team", isAboutProperty: false },
  member_left: { label: "Team", setting: "Someone leaves your agency (owners only)", view: "team", actionLabel: "See your team", isAboutProperty: false },
  opportunity_assigned: { label: "Opportunity", setting: "An opportunity is assigned to you", view: "opportunities", actionLabel: "Open Opportunities", isAboutProperty: false },
  lead_assigned: { label: "Lead", setting: "You get a new lead", view: "leads", actionLabel: "Open the lead", isAboutProperty: false },
  lead_moved: { label: "Lead", setting: "A lead of yours is passed on", view: "leads", actionLabel: "Open the lead", isAboutProperty: false },
  lead_unanswered: { label: "Lead", setting: "A lead is waiting and nobody has answered it (owners only)", view: "leads", actionLabel: "Open the lead", isAboutProperty: false },
  lead_message: { label: "Lead", setting: "There is news on a lead you have", view: "leads", actionLabel: "Open the lead", isAboutProperty: false },
};

export const notificationLabel = (kind: string): string => KINDS[kind]?.label ?? "Update";

/** A kind this page does not know yet is called by the server's own word for it. */
export function notificationSettingLabel(kind: string): string {
  const words = kind.replace(/_/g, " ");
  return KINDS[kind]?.setting ?? `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
}

/** Whether it came from an alert the person set, rather than from their agency. */
export const isAlertKind = (kind: string): boolean => KINDS[kind]?.isAboutProperty === true || kind === "mortgage_rate";

export interface NotificationTarget {
  view: WorkspaceViewKey;
  propertyId: string | null;
  /** The client, listing, valuation or lead to open there. */
  itemId: string | null;
  actionLabel: string;
}

/** What a row opens, or null when there is nothing left or nothing named to open. */
export function notificationTarget(item: Pick<Notification, "kind" | "property_id" | "target_view" | "target_id">, isListed: (propertyId: string) => boolean): NotificationTarget | null {
  const known = KINDS[item.kind];
  const view = known?.view ?? item.target_view ?? "";
  if (!isWorkspaceViewKey(view)) return null;
  if (item.property_id === null ? known?.isAboutProperty : !isListed(item.property_id)) return null;
  return { view, propertyId: item.property_id, itemId: item.target_id ?? null, actionLabel: known?.actionLabel ?? `Open ${viewOf(view)?.label}` };
}

/** Marks one notification read. An unknown id, or one already read, changes nothing. */
export function withNotificationRead(list: NotificationList, notificationId: string, readAtIso: string): NotificationList {
  const target = list.notifications.find((n) => n.id === notificationId);
  if (!target || target.read_at !== null) return list;
  return {
    unread_count: Math.max(0, list.unread_count - 1),
    notifications: list.notifications.map((n) => (n.id === notificationId ? { ...n, read_at: readAtIso } : n)),
  };
}

/**
 * Marks everything read. unread_count goes to zero even when the list holds
 * only the first page: the server marks them all, not just the ones loaded.
 */
export function withAllNotificationsRead(list: NotificationList, readAtIso: string): NotificationList {
  if (list.unread_count === 0 && list.notifications.every((n) => n.read_at !== null)) return list;
  return {
    unread_count: 0,
    notifications: list.notifications.map((n) => (n.read_at === null ? { ...n, read_at: readAtIso } : n)),
  };
}
