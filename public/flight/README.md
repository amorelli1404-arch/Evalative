# Evalative drone flight, website edition

A self-contained page: start screen, drone button, a 39-second flight through a real 3D home scan, 12 sample furniture prices.
It holds **no home value, no upgrade figures and no sales records**. Nothing is loaded from other servers.

## Put it on the Next.js site

1. Copy this whole `flight/` folder to `public/flight/`.
2. In `next.config.js`, add one line to `rewrites()`:

   ```js
   { source: "/flight", destination: "/flight/index.html" },
   ```

3. Link to it with a plain `<a href="/flight">`, not `next/link`: it is a static page, like `/tours`.
4. Optional, in `headers()`: cache `/flight/media/:path*` with `public, max-age=31536000, immutable`. The clips have a version in their names.

Keep all files together. The page works at `/flight`, `/flight/` and `/flight/index.html`.
It downloads about 11 MB, so link to it. Do not preload it on the homepage.

## Keep

- On the Evalative site: the link back to the homepage on the start screen (`.cover-back` in `index.html`). It is not in the flight's own repository, so add it again after copying a newer version.
- The 3D scene credit on screen (CC BY 4.0) and `CREDITS.txt`.
- The words "sample prices".
