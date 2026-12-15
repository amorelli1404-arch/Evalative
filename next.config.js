/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      { source: "/tours", destination: "/tours/tours.html" },
      { source: "/tours/engine", destination: "/tours/engine.html" },
    ];
  },
};

module.exports = nextConfig;
