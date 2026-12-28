/*
 * public/notify-sw.js
 *
 * Shows a browser notification for whoever turned them on in Settings
 * (lib/browserPush.ts). The push carries no content, so nothing about an
 * agency or a client passes through the browser's push service: it only says
 * that there is something new, and a click opens the list in the dashboard.
 * It answers no requests of the page.
 */

const LIST_URL = "/dashboard#notifications";
/** WorkspaceTopBar.tsx listens for it. */
const OPEN_LIST = "evalative:open-notifications";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("push", (event) => {
  // One tag, so several in a row are one notification.
  event.waitUntil(self.registration.showNotification("You have something new in Evalative", { icon: "/apple-icon.png", tag: "evalative-news", renotify: true }));
});

async function openList() {
  const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const dashboard = pages.find((page) => /^\/dashboard(\/|$)/.test(new URL(page.url).pathname));
  if (dashboard === undefined) return self.clients.openWindow(LIST_URL);
  dashboard.postMessage(OPEN_LIST);
  return dashboard.focus();
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openList());
});
