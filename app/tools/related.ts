// The same map drives links in both directions.
export const workflows = [
  {
    feature: "monitoring",
    label: "Monitor services and scheduled jobs",
    tools: [
      "health",
      "uptime",
      "tls",
      "http",
      "dns",
      "propagation",
      "records",
      "domain",
      "cron",
    ],
  },
  {
    feature: "journeys",
    label: "Test customer journeys",
    tools: ["speed", "vitals", "screenshot", "redirects"],
  },
  {
    feature: "investigation",
    label: "Investigate changes and failures",
    tools: ["email", "robots", "sitemap", "headers"],
  },
  {
    feature: "learning",
    label: "Review incidents and availability",
    tools: ["sla", "slo", "cost", "postmortem"],
  },
  {
    feature: "status",
    label: "Publish service updates",
    tools: ["statuspage", "badge"],
  },
];
