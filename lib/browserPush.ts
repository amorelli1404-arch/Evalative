/**
 * lib/browserPush.ts
 *
 * Notifications from the browser itself, while no page of ours is open. The
 * person turns them on here, in one browser at a time; what they are told
 * about is a setting of their account (lib/api/notificationSettings.ts).
 * What the browser shows is in public/notify-sw.js.
 */

const WORKER_URL = "/notify-sw.js";
/** Whose browser it is. The browser keeps its subscription when somebody else signs in, and it is not theirs. */
const OWNER_KEY = "evalative.push.account.v1";

/** "blocked": the browser will not ask again, so only its own settings help. */
export type PushStatus = "on" | "off" | "blocked";

export function isPushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function ownerOf(): string | null {
  try {
    return window.localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

function rememberOwner(accountId: string | null): void {
  try {
    if (accountId === null) window.localStorage.removeItem(OWNER_KEY);
    else window.localStorage.setItem(OWNER_KEY, accountId);
  } catch {
    // Storage is blocked: Settings then offers to turn it on again, which does no harm.
  }
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration(WORKER_URL);
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export async function readPushStatus(accountId: string): Promise<PushStatus> {
  if (Notification.permission === "denied") return "blocked";
  const isOn = Notification.permission === "granted" && ownerOf() === accountId && (await currentSubscription()) !== null;
  return isOn ? "on" : "off";
}

/** The one who used this browser before turned it on, and it would go on telling of their news. The server forgets it at the next send. */
export async function dropSomebodyElsesPush(accountId: string): Promise<void> {
  const owner = isPushSupported() ? ownerOf() : null;
  if (owner === null || owner === accountId) return;
  await (await currentSubscription())?.unsubscribe();
  rememberOwner(null);
}

/** Asks the browser, so call it only for a press of a button. "off" when the person closed the question unanswered. Rejects when it could not be set up. */
export async function turnPushOn(accountId: string, publicKey: string, save: (endpoint: string) => Promise<void>): Promise<PushStatus> {
  const answer = await Notification.requestPermission();
  if (answer !== "granted") return answer === "denied" ? "blocked" : "off";
  await navigator.serviceWorker.register(WORKER_URL);
  const { pushManager } = await navigator.serviceWorker.ready;
  // An earlier one may be somebody else's, or made with another key: a new one has an address of its own.
  await (await pushManager.getSubscription())?.unsubscribe();
  const subscription = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
  try {
    await save(subscription.endpoint);
  } catch (err) {
    await subscription.unsubscribe();
    throw err;
  }
  rememberOwner(accountId);
  return "on";
}

export async function turnPushOff(remove: (endpoint: string) => Promise<void>): Promise<PushStatus> {
  const subscription = await currentSubscription();
  if (subscription !== null) {
    await remove(subscription.endpoint);
    await subscription.unsubscribe();
  }
  rememberOwner(null);
  return "off";
}
