/**
 * lib/api/notificationSettings.ts
 *
 * How the signed-in person is told about each kind of news, and the browsers
 * they want told (routes/notifications.py). A backend that does not have
 * these routes yet answers 404, and Settings then offers nothing about them.
 */

import { z } from "zod";
import { request, requestNoContent, type GetToken } from "./client";

const SETTINGS_PATH = "/notifications/settings";
const PUSH_PATH = "/notifications/push-subscriptions";

const NotificationSettingSchema = z.object({ kind: z.string(), in_app: z.boolean(), email: z.boolean(), push: z.boolean() });
export type NotificationSetting = z.infer<typeof NotificationSettingSchema>;
export type NotificationChannel = Exclude<keyof NotificationSetting, "kind">;

export const NotificationSettingsSchema = z.object({
  email_available: z.boolean(),
  /** What a browser needs to subscribe. Null where the service cannot send to browsers. */
  push_public_key: z.string().nullable(),
  settings: z.array(NotificationSettingSchema),
});
export type NotificationSettings = z.infer<typeof NotificationSettingsSchema>;

export function getNotificationSettings(getToken: GetToken): Promise<NotificationSettings> {
  return request(getToken, SETTINGS_PATH, NotificationSettingsSchema);
}

/** Resolves with all of the settings as they are now. */
export function updateNotificationSetting(getToken: GetToken, kind: string, channel: NotificationChannel, isOn: boolean): Promise<NotificationSettings> {
  return request(getToken, SETTINGS_PATH, NotificationSettingsSchema, { method: "PATCH", body: JSON.stringify({ kind, [channel]: isOn }) });
}

/** `endpoint` is the address the browser's own push service gave it. */
export function addPushSubscription(getToken: GetToken, endpoint: string): Promise<void> {
  return requestNoContent(getToken, PUSH_PATH, { method: "POST", body: JSON.stringify({ endpoint }) });
}

export function removePushSubscription(getToken: GetToken, endpoint: string): Promise<void> {
  return requestNoContent(getToken, `${PUSH_PATH}/remove`, { method: "POST", body: JSON.stringify({ endpoint }) });
}
