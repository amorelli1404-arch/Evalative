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
  // The tour film and its posters/stills carry a version in the file name (-v1),
  // so they can be cached as immutable (build-spec §5.2).
  async headers() {
    return [
      {
        source: "/media/tour/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
  async rewrites() {
    return [
      { source: "/tours", destination: "/tours/tours.html" },
      { source: "/tours/engine", destination: "/tours/engine.html" },
    ];
  },
};

module.exports = nextConfig;
