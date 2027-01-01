/**
 * instrumentation-client.ts
 *
 * Next.js runs this in the browser before anything else of a page.
 *
 * Zod checks what comes in (lib/api). By default it first tries whether it may
 * turn text into code. The site forbids that (browser-protections.js), and
 * every page would report a blocked attempt. Zod checks the same things
 * without it.
 */

import { config } from "zod/v4/core";

config({ jitless: true });
