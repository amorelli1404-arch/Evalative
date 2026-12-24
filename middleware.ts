import { clerkMiddleware } from "@clerk/nextjs/server";

export default clerkMiddleware();

// Only the dashboard and the account pages. With a Clerk test key this check sends every visitor without
// cookies through a redirect, and search engines keep no cookies: on a public page they would go round
// for ever and never read it. Public pages show who is logged in from the browser alone.
export const config = {
  matcher: ["/dashboard/:path*", "/sign-in/:path*", "/sign-up/:path*"],
};
