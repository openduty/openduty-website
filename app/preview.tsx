"use client";

import { ServerArt } from "./server-art";
import { useEffect, useState } from "react";
import {
  Pause,
  Play,
  ChevronDown,
  Globe,
  Database,
  Braces,
  ShoppingCart,
} from "lucide-react";

const checks = [
  ["api.acme.io", Braces, 142, [99.99, 99.98, 99.97]],
  ["acme.io", Globe, 88, [100, 100, 100]],
  ["db.internal:5432", Database, 12, [99.97, 99.96, 99.94]],
  ["checkout.acme.io", ShoppingCart, 231, [99.95, 99.93, 99.92]],
] as const;

const stages = [
  {
    id: "check",
    caption: "Checking API from 3 regions",
    status: "All systems operational",
  },
  {
    id: "partial",
    caption: "1 region reports HTTP 503",
    status: "Regional API failure",
  },
  {
    id: "down",
    caption: "2 regions confirm the outage",
    status: "API unavailable",
  },
  {
    id: "page",
    caption: "Paging the on-call engineer",
    status: "API unavailable",
  },
  {
    id: "ack",
    caption: "Acknowledged in Slack",
    status: "API incident acknowledged",
  },
  {
    id: "recovery",
    caption: "All 3 regions return HTTP 200",
    status: "All systems operational",
  },
] as const;

export function IncidentDemo({ children }: { children: React.ReactNode }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const { id, caption, status } = stages[index];
  const down = id === "down" || id === "page" || id === "ack";
  const partial = id === "partial";
  const recovered = id === "recovery";

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setPlaying(!motion.matches);
    sync();
    motion.addEventListener("change", sync);
    return () => motion.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex((i) => (i + 1) % stages.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [playing]);

  return (
    <div className="demo" data-stage={id} data-playing={playing}>
      <section className="hero">
        {children}
        <figure className="min-w-0">
          <ServerArt failed={down || partial} />
          <figcaption className="flex items-center justify-center gap-2 font-mono text-xs text-muted">
            <button
              type="button"
              className="flex items-center gap-1.5 rounded-full border border-line px-2.5 py-2 hover:bg-sand cursor-pointer"
              aria-label={
                playing ? "Pause incident demo" : "Play incident demo"
              }
              onClick={() => setPlaying(!playing)}
            >
              {playing ? (
                <Pause size={12} fill="currentColor" />
              ) : (
                <Play size={12} fill="currentColor" />
              )}{" "}
              Demo
            </button>
            <span className="caption" key={id}>
              {caption}
            </span>
          </figcaption>
        </figure>
      </section>
      <Preview
        status={status}
        down={down}
        partial={partial}
        recovered={recovered}
      />
    </div>
  );
}

function Preview({
  status,
  down,
  partial,
  recovered,
}: {
  status: string;
  down: boolean;
  partial: boolean;
  recovered: boolean;
}) {
  const [period, setPeriod] = useState(0);
  return (
    <section className="preview" aria-label="Example monitoring dashboard">
      <p className="border-b border-line px-4 py-2 text-xs text-muted sm:px-7">
        Illustrative demo with sample data
      </p>
      <div className="flex items-center justify-between border-b border-line px-4 py-5 sm:px-7">
        <h2 className="flex items-center gap-3 font-semibold tracking-tight sm:text-lg">
          <span
            className={`size-2.5 rounded-full ring-5 ${down ? "bg-ink ring-ink/15" : partial ? "bg-blue-300 ring-blue-300/15" : "bg-ok ring-ok/12"}`}
          />
          {status}
        </h2>
        <div className="relative">
          <select
            aria-label="Monitoring period"
            className="cursor-pointer appearance-none rounded-lg border border-line py-2 pr-7 pl-3 text-xs font-medium sm:text-sm"
            value={period}
            onChange={(event) => setPeriod(Number(event.target.value))}
          >
            {["Last 24 hours", "Last 7 days", "Last 30 days"].map((item, i) => (
              <option key={item} value={i}>
                {item}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2"
            size={14}
          />
        </div>
      </div>
      {checks.map(([name, Icon, ms, uptime], row) => (
        <div className="monitor" key={name}>
          <span className="flex items-center gap-3 font-medium">
            <Icon size={18} className="text-muted" />
            {name}
          </span>
          <span className="history" aria-hidden>
            {Array.from({ length: 68 }, (_, i) => (
              <i
                key={i}
                className={
                  row === 0 && ((i === 67 && down) || (i === 66 && recovered))
                    ? "bg-ink"
                    : row === 0 && partial && i === 67
                      ? "bg-blue-300"
                      : row !== 1 && i === (row * 17 + 10 + period * 8) % 68
                        ? "bg-blue-300"
                        : "bg-blue-500"
                }
              />
            ))}
          </span>
          <span className="font-medium">{uptime[period]}%</span>
          <span className="text-muted">
            {row === 0 && down ? "503" : `${ms + period * (row + 1)} ms`}
          </span>
        </div>
      ))}
    </section>
  );
}
