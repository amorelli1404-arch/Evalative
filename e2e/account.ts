import type { BrowserContext } from "@playwright/test";

/**
 * Who is logged in, for the tests of /dashboard. Clerk's script is replaced
 * inside the test's own browser by a few lines that name an account; no real
 * account, no password and no request to Clerk. The app and its log-in stay
 * as they are: nothing here is part of the site.
 */
export interface TestAccount {
  /** null: nobody is logged in. */
  name: string | null;
  /** The plan the account has, as Clerk writes it in the session. "pro" is from before the plans became one. */
  plan?: "pro" | "max";
}

/** Runs in the page, in the place of Clerk's own script. */
function standIn({ name, plan }: TestAccount) {
  const [firstName, lastName] = (name ?? "").split(" ");
  const user = { id: "user_test", firstName, lastName, fullName: name, username: null, imageUrl: "", primaryEmailAddress: null, emailAddresses: [], publicMetadata: {}, unsafeMetadata: {} };
  const claims = { v: 2, sid: "sess_test", sub: user.id, pla: plan ? `u:${plan}` : "", fea: "", __raw: "test" };
  const session = { id: "sess_test", status: "active", user, actor: null, factorVerificationAge: null, lastActiveOrganizationId: null, lastActiveToken: { jwt: { claims } }, getToken: async () => "test" };
  const nobody = { user: null, session: null, organization: null, client: { sessions: [], activeSessions: [] } };
  let now: object = name === null ? nobody : { user, session, organization: null, client: { sessions: [session], activeSessions: [session] } };
  const listeners = new Set<(state: object) => void>();
  const nothing = () => undefined;
  const clerk = {
    version: "test",
    loaded: false,
    async load() {
      clerk.loaded = true;
    },
    addListener(listener: (state: object) => void) {
      listeners.add(listener);
      listener(now);
      return () => listeners.delete(listener);
    },
    async signOut() {
      Object.assign(clerk, (now = nobody));
      listeners.forEach((listener) => listener(now));
    },
    mountUserButton: nothing,
    unmountUserButton: nothing,
    openSignIn: nothing,
    __unstable__updateProps: nothing,
    ...now,
  };
  Object.assign(window, { Clerk: clerk });
}

export async function logInAs(context: BrowserContext, account: TestAccount) {
  await context.route(/^https?:\/\/[^/]*clerk[^/]*\/npm\/@clerk\/clerk-js@/i, (route) =>
    route.fulfill({ contentType: "text/javascript", body: `(${standIn.toString()})(${JSON.stringify(account)})` }),
  );
}
