import type { NextConfig } from "next";

const workers = process.env.BUILD_TARGET === "workers";

const nextConfig: NextConfig = {
  output: workers ? "export" : "standalone",
  // Cloudflare serves the same homepage header via public/_headers.
  headers: workers ? undefined : () => [
    {
      source: "/",
      headers: [
        {
          key: "Link",
          value: '<https://app.openduty.com/api/v1/openapi.json>; rel="service-desc"; type="application/json"',
        },
      ],
    },
  ],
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
