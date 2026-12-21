/**
 * lib/notifications.ts
 *
 * What a notification list looks like the moment the user marks something
 * read, before the server has answered. Pure, so the hook that uses these
 * (lib/api/hooks.ts's useNotifications) can show the change at once and the
 * rules are tested without a browser.
 */

import type { NotificationList } from "./api/client";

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
