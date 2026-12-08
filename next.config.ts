import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Off on purpose: every page is behind login and shows live, per-user data,
  // so we use classic request-time rendering rather than Cache Components.
  cacheComponents: false,
  reactCompiler: true,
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
