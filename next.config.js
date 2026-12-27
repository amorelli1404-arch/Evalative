/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // next/image serves AVIF first, then WebP (build-spec §5.2). Default deviceSizes kept.
  images: {
    formats: ["image/avif", "image/webp"],
    // A resized photo keeps for a day. The default is one minute, after which the server resizes it all over again.
    // After replacing a photo under the same name, delete .next/cache/images on your own computer.
    minimumCacheTTL: 86400,
  },
  async redirects() {
    return [
      // The drone tours that stood here before the 3D flight.
      ...["/tours", "/tours/:path*"].map((source) => ({ source, destination: "/flight", permanent: false })),
      // Pro and Max became one plan. The rest of the address (?view=) goes along.
      { source: "/demo-dashboard-pro", destination: "/demo-dashboard-max", permanent: true },
    ];
  },
  async rewrites() {
    return [{ source: "/flight", destination: "/flight/index.html" }];
  },
  async headers() {
    // The flight's clips have a version in their names, so a browser may keep them: a new clip gets a new name.
    return [{ source: "/flight/media/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }];
  },
};

module.exports = nextConfig;
