"use client";
import { useState } from "react";
import Link from "next/link";
import {
  Search,
  ArrowUpRight,
  Activity,
  Gauge,
  Globe,
  LockKeyhole,
  FileCode2,
  Route,
  ChartNoAxesCombined,
  Monitor,
  Network,
  RadioTower,
  List,
  CalendarDays,
  Mail,
  Bot,
  Workflow,
  Timer,
  Clock,
  Calculator,
  ShieldCheck,
  Target,
} from "lucide-react";
import catalog from "./catalog.json";
const icons = {
  badge: ChartNoAxesCombined,
  health: Activity,
  speed: Gauge,
  uptime: Globe,
  tls: LockKeyhole,
  http: FileCode2,
  headers: ShieldCheck,
  redirects: Route,
  vitals: ChartNoAxesCombined,
  screenshot: Monitor,
  dns: Network,
  propagation: RadioTower,
  records: List,
  domain: CalendarDays,
  email: Mail,
  robots: Bot,
  sitemap: Workflow,
  sla: Timer,
  slo: Target,
  cron: Clock,
  cost: Calculator,
  postmortem: FileCode2,
  statuspage: Monitor,
};
const groups = ["All", ...new Set(catalog.map((t) => t.group))];
export function Directory() {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("All");
  const matches = catalog.filter(
    (t) =>
      (group === "All" || group === t.group) &&
      [t.title, t.group, t.hint, t.slug]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-5 border-b border-line pb-6">
        <label className="flex w-full items-center gap-3 rounded-lg border border-line px-4 py-3 focus-within:ring-2 focus-within:ring-accent lg:w-80">
          <Search className="text-accent" size={18} />
          <input
            aria-label="Search tools"
            type="search"
            className="min-w-0 flex-1 outline-none"
            placeholder="Search tools"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-1">
          {groups.map((g) => (
            <button
              key={g}
              aria-pressed={group === g}
              onClick={() => setGroup(g)}
              className="cursor-pointer rounded-lg px-3 py-2 text-sm font-medium hover:bg-sand aria-pressed:bg-ink aria-pressed:text-white"
            >
              {g}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {matches.map((t) => {
          const Icon = icons[t.id as keyof typeof icons];
          return (
            <Link
              key={t.id}
              prefetch={false}
              href={"/tools/" + t.slug}
              className="group border-b border-line py-7 hover:border-accent"
            >
              <div className="mb-4 flex items-center justify-between">
                <Icon className="text-accent" size={24} />
                <ArrowUpRight
                  size={18}
                  className="text-muted group-hover:text-accent"
                />
              </div>
              <h2 className="text-lg font-semibold tracking-tight group-hover:text-accent">
                {t.title}
              </h2>
              <p className="mt-1.5 text-sm leading-6 text-muted">{t.hint}</p>
            </Link>
          );
        })}
      </div>
      {!matches.length && (
        <p className="py-10" role="status">
          No matching tools.{" "}
          <button
            className="cursor-pointer text-accent underline"
            onClick={() => {
              setQuery("");
              setGroup("All");
            }}
          >
            Clear filters
          </button>
        </p>
      )}
    </>
  );
}
