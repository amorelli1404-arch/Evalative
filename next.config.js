const { browserProtections } = require("./browser-protections");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // next/image serves AVIF first, then WebP (build-spec §5.2). Default deviceSizes kept.
  images: {
    formats: ["image/avif", "image/webp"],
    // A resized photo keeps for a day. The default is one minute, after which the server resizes it all over again.
    // After replacing a photo under the same name, delete .next/cache/images on your own computer.
    minimumCacheTTL: 86400,
    // The qualities the pages ask for. Any other is refused, so nobody can have the server make one photo a hundred ways.
    qualities: [60, 70, 72, 74],
  },
  async headers() {
    return [
      ...browserProtections(process.env),
      {
        // A private link: its address is the key, so no search engine lists it, no other site is told it and nothing in between keeps the page.
        source: "/r/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
      {
        // The 3D flight's films. A new film gets a new name (public/flight/README.md).
        source: "/flight/media/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
  async rewrites() {
    // The 3D flight is a page of its own, with its own scripts and films: public/flight.
    return [{ source: "/flight", destination: "/flight/index.html" }];
  },
  async redirects() {
    const lead = (sources, destination, permanent) => sources.map((source) => ({ source, destination, permanent }));
    return [
      // Earlier addresses of the sample dashboard. The rest of the address (?view=) goes along by itself.
      ...lead(["/demo-dashboard-max", "/demo-dashboard-pro", "/demo-dashboard", "/demo"], "/sample-dashboard", true),
      ...lead(["/contact-sales"], "/book-a-demo", true),
      // Pages that are gone: the nearest one that is left.
      ...lead(["/property-report", "/plans"], "/pricing", false),
      ...lead(["/tours", "/tours/:path*"], "/flight", false),
    ];
  },
};

module.exports = nextConfig;
