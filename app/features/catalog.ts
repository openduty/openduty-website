import {
  Activity,
  Route,
  Search,
  BellRing,
  CalendarDays,
  MessagesSquare,
  ChartNoAxesCombined,
  Server,
} from "lucide-react";

type Category = {
  id: string;
  icon: typeof Activity;
  label: string;
  summary: string;
  title: string;
  example: string;
  features: [name: string, description: string, guide: string][];
};

export const catalog: Category[] = [
  {
    id: "monitoring",
    icon: Activity,
    label: "Monitoring",
    summary: "Check APIs, databases and scheduled jobs from public regions or your own network.",
    title: "Confirm outages across locations",
    example:
      "One region reports a checkout error. With a two-location threshold, you can see the partial failure before a second region confirms the outage.",
    features: [
      [
        "Distributed checks",
        "Run agents inside private networks or use shared locations for verified public sites. Choose how many failures confirm an outage and see partial failures separately.",
        "hosted-locations",
      ],
      [
        "Web and network tests",
        "Check HTTP responses, keywords, JSON, download speed and latency. Test DNS records, TCP, ping, SMTP, gRPC health and libp2p reachability.",
        "agents",
      ],
      [
        "Certificates and domains",
        "Catch approaching domain or TLS expiry. Verify certificate names, chains and pins before connection errors reach customers.",
        "agents",
      ],
      [
        "Hosts and databases",
        "Track CPU, memory, disk and load. Check whether PostgreSQL and Redis respond even when the web front end looks healthy.",
        "agents",
      ],
      [
        "Scheduled jobs",
        "Add heartbeat pings to backups, imports and cron jobs. Get paged when a job reports failure or misses its deadline.",
        "heartbeats",
      ],
      [
        "Custom checks",
        "Let a script, CI job or external system report OK, warning or critical. Use plugin examples for Python, Node, Go, shell, Kubernetes, GitHub Actions and Lambda.",
        "building-plugins",
      ],
    ],
  },
  {
    id: "journeys",
    icon: Route,
    label: "User journeys",
    summary: "Run a real browser through checkout or test a sequence of authenticated API requests.",
    title: "Test the steps a customer takes",
    example:
      "Your storefront returns HTTP 200, but the Pay button does nothing. A browser check can catch the missing confirmation and show you the screen where it stopped.",
    features: [
      [
        "Browser journeys",
        "Use the Chrome runner to open pages, fill in forms, click buttons and check for expected text. Review step timings and screenshots when a step fails.",
        "browser-journeys",
      ],
      [
        "Multi-step HTTP checks",
        "Sign in once and reuse cookies across requests to the same site. Pass a token or order ID from one response into the next request.",
        "journeys",
      ],
    ],
  },
  {
    id: "routing",
    icon: BellRing,
    label: "Alert routing",
    summary: "Group repeated alerts, filter expected failures and escalate unanswered pages.",
    title: "Route checkout failures to the right team",
    example:
      "A burst of payment errors can generate hundreds of alerts. Group them by service so the payments team gets one incident to investigate.",
    features: [
      [
        "Incoming alerts",
        "Connect Alertmanager, GitHub Actions, PagerDuty-compatible events or the native alerts API. Map fields from other JSON webhooks without writing an adapter.",
        "integrations",
      ],
      [
        "Filtering and grouping",
        "Drop expected noise, adjust urgency and route alerts to the service that owns them. Group related alerts and deduplicate repeated triggers.",
        "alert-rules",
      ],
      [
        "Escalation policies",
        "Assign each service a policy. Set who gets the first page and who steps in if nobody acknowledges it.",
        "agent-playbook",
      ],
      [
        "Maintenance windows",
        "Hold pages during planned work and publish an optional maintenance note. Problems that clear during the window can stay off the public history.",
        "integrations",
      ],
    ],
  },
  {
    id: "on-call",
    icon: CalendarDays,
    label: "On-call",
    summary: "Schedule rotations, swap shifts and acknowledge incidents in Slack or Telegram.",
    title: "Keep shifts covered",
    example:
      "The primary responder is away today. A temporary override sends the checkout page to their replacement without changing the rest of the rotation.",
    features: [
      [
        "Rotations and handoffs",
        "Plan coverage with schedules, temporary overrides and shift swaps. Subscribe to a personal calendar feed and get a reminder before a shift.",
        "oncall",
      ],
      [
        "Personal notification rules",
        "Choose channels and delays by urgency. Reach responders by email, SMS, voice, push, ntfy or Pushover using configured providers.",
        "notifications",
      ],
      [
        "Chat integrations",
        "Send alerts to Slack, Telegram, Discord, Teams, Mattermost, Google Chat or Matrix. Add a delivery webhook for a channel of your own.",
        "integrations",
      ],
      [
        "Actions from chat",
        "Acknowledge and resolve incidents in Slack or Telegram with linked accounts. Use Slack commands to act without leaving the conversation.",
        "slack-chatops",
      ],
      [
        "Mobile access",
        "Install the web app and enable Web Push. Teams building their own mobile clients can connect through the optional push relay.",
        "push-and-mobile",
      ],
      [
        "Runbooks",
        "Attach a recovery guide to a service. Each incident links directly to the instructions so responders can start even when the usual expert is away.",
        "runbooks-and-reviews",
      ],
    ],
  },
  {
    id: "investigation",
    icon: Search,
    label: "Investigation",
    summary: "Compare related incidents, inspect recent changes and find fixes from past outages.",
    title: "See what changed before the alert",
    example:
      "Checkout and payments fail minutes apart. Check whether both depend on the same database, then compare the latest deployment with the first error.",
    features: [
      [
        "Related incidents",
        "Review suggestions based on timing, dependencies and shared infrastructure. You decide whether to link, merge or dismiss them. Suggestions alone never suppress a page.",
        "related-incidents",
      ],
      [
        "Read-only investigation",
        "An optional investigator collects logs, metrics, pod restarts and recent deployments while paging continues. Each finding includes the query used to collect it.",
        "investigator",
      ],
      [
        "Past resolutions",
        "Search resolved incidents for similar symptoms. Read the previous fix, review notes and service runbook alongside the current incident.",
        "similar-incidents",
      ],
      [
        "Slack incident channels",
        "Automatically open a dedicated channel for qualifying incidents so responders can coordinate while the normal paging policy runs.",
        "slack-incident-channels",
      ],
    ],
  },
  {
    id: "status",
    icon: MessagesSquare,
    label: "Status pages",
    summary: "Publish customer updates by email and SMS or keep an internal page for staff.",
    title: "Keep customers and staff informed",
    example:
      "Mark checkout as degraded while browsing stays available. Customers can subscribe to recovery updates, and support staff can follow a private page.",
    features: [
      [
        "Private status pages",
        "Limit access to signed-in members of your organization. Share internal outages and maintenance windows with staff.",
        "private-status-pages",
      ],
      [
        "Public status pages",
        "Publish service components on a custom domain. Show degraded service, major outages or maintenance automatically while keeping internal incident evidence private.",
        "integrations",
      ],
      [
        "Incident updates",
        "Post an investigation, identify the problem, report progress as you monitor recovery and let visitors know when the incident is resolved.",
        "status-subscribers",
      ],
      [
        "Email and SMS subscriptions",
        "Let people opt in to updates and stage changes. Confirmation and unsubscribe links give subscribers control over what they receive.",
        "status-subscribers",
      ],
      [
        "Public history",
        "Show the worst status for each of the past 90 days. The incident-free share counts days without incidents. A JSON endpoint lets other tools read status.",
        "integrations",
      ],
    ],
  },
  {
    id: "learning",
    icon: ChartNoAxesCombined,
    label: "Reliability & reviews",
    summary: "Track error budgets, recurring incidents and after-hours pages in weekly reports.",
    title: "Find the patterns behind outages",
    example:
      "The weekly report shows how often checkout failed and who got paged after hours. Use that history to decide which recurring failure to fix first.",
    features: [
      [
        "Weekly reliability report",
        "Compare incident counts with the previous period, spot repeated failures and see how many pages arrived outside working hours. Read the report in OpenDuty or by email.",
        "weekly-reliability-report",
      ],
      [
        "Reliability targets",
        "Set a service level objective for a check. Track the remaining allowance for failures and alert when errors consume that budget too quickly.",
        "slos",
      ],
      [
        "Response analytics",
        "Compare mean and median acknowledgment and resolution times. Break down alert volume and incidents by day and service, and see who gets paged most.",
        "analytics",
      ],
      [
        "Incident timelines",
        "Review response activity alongside deployments and other changes. A nearby release gives investigators a lead to verify.",
        "changes",
      ],
      [
        "Post-incident reviews",
        "Record what happened and what the team learned alongside the incident so future responders can build on that experience.",
        "runbooks-and-reviews",
      ],
      [
        "Optional AI assistance",
        "Enable alert explanations or request a draft root-cause analysis for human review. Review what data goes to the model provider before enabling either option.",
        "root-cause-drafts",
      ],
      [
        "External investigation",
        "Connect OpenSRE to investigate incidents through a one-way integration. Keep paging decisions with OpenDuty.",
        "opensre",
      ],
    ],
  },
  {
    id: "platform",
    icon: Server,
    label: "Deployment & access",
    summary: "Self-host with PostgreSQL, manage checks in Terraform and connect your identity provider.",
    title: "Run OpenDuty on your infrastructure",
    example:
      "Deploy the checkout monitor alongside your service with Terraform. Install an agent inside your network to check the private database it depends on.",
    features: [
      [
        "Open-source deployment",
        "Run the web UI, API and notification workers with PostgreSQL. Choose Docker Compose, systemd or Helm for Kubernetes and verify release signatures.",
        "install",
      ],
      [
        "Resilient operations",
        "Run multiple replicas and workers against shared PostgreSQL. Agents buffer results offline. A watchdog can warn when timers or notification delivery stall.",
        "",
      ],
      [
        "Capacity planning",
        "Benchmark checks on your own hardware and use the published test setup to estimate how much capacity your workloads need.",
        "check-capacity",
      ],
      [
        "Identity and access",
        "Protect accounts with two-factor authentication and connect an existing identity provider through OpenID Connect single sign-on.",
        "authentication",
      ],
      [
        "Terraform provider",
        "Manage services, escalation policies and basic HTTP checks in version control. Review changes alongside your infrastructure code.",
        "terraform",
      ],
      [
        "MCP server",
        "Read incidents, add notes and acknowledge pages from your editor. Your coding agent uses its own token with the same permissions and audit trail as the API.",
        "mcp",
      ],
      [
        "REST API and automation",
        "Manage services, checks and policies through the API. Use the automation guide for setup examples, verification steps and plugin development.",
        "agent-playbook",
      ],
      [
        "Migration tools",
        "Bring configurations from Grafana OnCall or Opsgenie. Check the mapping and review import warnings before switching who receives pages.",
        "migrate-grafana-oncall",
      ],
    ],
  },
];
