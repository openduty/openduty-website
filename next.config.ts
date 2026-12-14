import type { NextConfig } from "next";

const workers = process.env.BUILD_TARGET === "workers";

const nextConfig: NextConfig = {
  output: workers ? "export" : "standalone",
  cacheComponents: !workers,
  partialPrefetching: !workers,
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
