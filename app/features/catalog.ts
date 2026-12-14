import {
  Activity,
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
  title: string;
  example: string;
  features: [name: string, description: string, guide: string][];
};

export const catalog: Category[] = [
  {
    id: "monitoring",
    icon: Activity,
    label: "Monitoring",
    title: "Catch failures where people feel them",
    example:
      "A transit app can work at headquarters while riders across town see errors. Checks from several networks can reveal which riders are affected.",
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
    id: "routing",
    icon: BellRing,
    label: "Alert routing",
    title: "Turn repeated alerts into one response",
    example:
      "When a university opens enrollment, hundreds of failed requests can point to one database problem. Grouping gives the team one incident to work on while students wait.",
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
    title: "Share the responsibility for staying online",
    example:
      "A volunteer running a community helpline can swap a shift before a family commitment. The next alert reaches the person who agreed to cover.",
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
    id: "status",
    icon: MessagesSquare,
    label: "Status pages",
    title: "Tell people what’s happening",
    example:
      "If an appointment portal goes down, a clinic can post a phone booking option and notify patients when online scheduling returns. Patients can make plans without repeatedly refreshing the page.",
    features: [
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
    title: "Find the patterns behind outages",
    example:
      "A public benefits team could spot recurring failures near an application deadline, compare them with recent releases and prioritize a fix before the next filing period.",
    features: [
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
    title: "Run it on your own terms",
    example:
      "A small nonprofit can start with one server. As more partners depend on its service, the team can add agents and replicas while keeping incident records on infrastructure it controls.",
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
