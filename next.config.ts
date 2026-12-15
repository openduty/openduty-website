import type { NextConfig } from "next";

const workers = process.env.BUILD_TARGET === "workers";

const nextConfig: NextConfig = {
  output: workers ? "export" : "standalone",
  // Cloudflare serves the same headers via public/_headers.
  headers: workers ? undefined : () => [
    {
      source: "/.well-known/ai-catalog.json",
      headers: [
        { key: "Content-Type", value: "application/json" },
        { key: "Access-Control-Allow-Origin", value: "*" },
      ],
    },
    {
      source: "/.well-known/oauth-:document(protected-resource|authorization-server)",
      headers: [
        { key: "Content-Type", value: "application/json" },
        { key: "Access-Control-Allow-Origin", value: "*" },
      ],
    },
    {
      source: "/.well-known/api-catalog",
      headers: [
        {
          key: "Content-Type",
          value: 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
        },
        { key: "Access-Control-Allow-Origin", value: "*" },
      ],
    },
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
