import { describe, expect, it } from "vitest";
import type { Notification, NotificationList } from "./api/client";
import { withAllNotificationsRead, withNotificationRead } from "./notifications";

const NOW = "2026-12-21T20:00:00Z";

function note(id: string, readAt: string | null): Notification {
  return {
    id, kind: "price_change", property_id: "p1", title: "Estimated value up 4.2%", body: "…",
    previous_value: 650000, current_value: 677300, change_pct: 4.2, created_at: "2026-12-21T06:30:00Z", read_at: readAt,
  };
}

const LIST: NotificationList = { unread_count: 2, notifications: [note("a", null), note("b", null), note("c", "2026-12-20T00:00:00Z")] };

describe("withNotificationRead", () => {
  it("marks the one notification and lowers the unread count by one", () => {
    const next = withNotificationRead(LIST, "a", NOW);
    expect(next.unread_count).toBe(1);
    expect(next.notifications.map((n) => n.read_at)).toEqual([NOW, null, "2026-12-20T00:00:00Z"]);
  });

  it("leaves the original list untouched", () => {
    withNotificationRead(LIST, "a", NOW);
    expect(LIST.unread_count).toBe(2);
    expect(LIST.notifications[0].read_at).toBeNull();
  });

  it("changes nothing for one already read, keeping its first read time", () => {
    expect(withNotificationRead(LIST, "c", NOW)).toBe(LIST);
  });

  it("changes nothing for an id that is not in the list", () => {
    expect(withNotificationRead(LIST, "zzz", NOW)).toBe(LIST);
  });

  it("never takes the unread count below zero", () => {
    const odd: NotificationList = { unread_count: 0, notifications: [note("a", null)] };
    expect(withNotificationRead(odd, "a", NOW).unread_count).toBe(0);
  });
});

describe("withAllNotificationsRead", () => {
  it("marks every unread one and keeps earlier read times", () => {
    const next = withAllNotificationsRead(LIST, NOW);
    expect(next.unread_count).toBe(0);
    expect(next.notifications.map((n) => n.read_at)).toEqual([NOW, NOW, "2026-12-20T00:00:00Z"]);
  });

  it("zeroes the count even when unread ones are beyond the loaded page", () => {
    const firstPage: NotificationList = { unread_count: 40, notifications: [note("a", null)] };
    expect(withAllNotificationsRead(firstPage, NOW).unread_count).toBe(0);
  });

  it("returns the same list when there is nothing to mark", () => {
    const allRead: NotificationList = { unread_count: 0, notifications: [note("c", "2026-12-20T00:00:00Z")] };
    expect(withAllNotificationsRead(allRead, NOW)).toBe(allRead);
  });
});
