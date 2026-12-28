import type { NextConfig } from "next";

// Demo: static export served from Cloudflare (no server). Cache Components are not supported with export.
const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  // One worker per core starves a laptop with other things open: pages then time out at 60 seconds each.
  experimental: { cpus: 4 },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
