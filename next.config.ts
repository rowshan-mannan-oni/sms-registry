import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Off on purpose: every page is behind login and shows live, per-user data,
  // so we use classic request-time rendering rather than Cache Components.
  cacheComponents: false,
  reactCompiler: true,
  // The dev-only Next.js button would otherwise cover the user menu in the sidebar.
  devIndicators: { position: "bottom-right" },
  // Assessments and results now live under their module; old list links still land somewhere.
  redirects: async () => [
    { source: "/staff/assessments", destination: "/staff/modules", permanent: false },
    { source: "/student/assessments", destination: "/student/modules", permanent: false },
    { source: "/student/results", destination: "/student/modules", permanent: false },
  ],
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
