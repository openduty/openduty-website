"use client";

import { useEffect, useState } from "react";
import { Activity } from "lucide-react";

type Snapshot = {
  checks24h: number;
  enabledMonitors: number;
  measuredAt: string;
};
const number = new Intl.NumberFormat("en-US");

export function CloudActivity() {
  const [data, setData] = useState<Snapshot | null>(null);
  useEffect(() => {
    let current: AbortController | undefined;
    async function refresh() {
      if (document.hidden) return;
      current?.abort();
      const controller = new AbortController();
      current = controller;
      const timer = setTimeout(() => controller.abort(), 9000);
      try {
        const response = await fetch("/api/activity", {
          signal: controller.signal,
        });
        if (!response.ok) throw Error();
        const snapshot: Snapshot = await response.json();
        if (controller === current) setData(snapshot);
      } catch {
        if (controller === current) setData(null);
      } finally {
        clearTimeout(timer);
      }
    }
    void refresh();
    const interval = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
      current?.abort();
      current = undefined;
    };
  }, []);

  if (!data) return null;
  return (
    <section
      aria-label="OpenDuty Cloud activity"
      className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-2xl border border-line bg-sand px-6 py-5"
    >
      <div className="flex w-full items-center gap-3 md:w-auto">
        <Activity aria-hidden className="text-accent" size={24} />
        <div>
          <div className="font-semibold">OpenDuty Cloud (trial)</div>
          <time className="text-xs text-muted" dateTime={data.measuredAt}>
            Updated {new Date(data.measuredAt).toISOString().slice(11, 16)} UTC
          </time>
        </div>
      </div>
      <dl className="flex flex-1 flex-wrap gap-x-12 gap-y-3 md:justify-end">
        {[
          ["Checks in the last 24 hours", data.checks24h],
          ["Enabled monitors", data.enabledMonitors],
        ].map(([label, count]) => (
          <div
            key={label}
            className="flex flex-col-reverse lg:flex-row-reverse lg:items-center lg:gap-3"
          >
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="text-2xl font-semibold tracking-tight text-accent tabular-nums">
              {number.format(Number(count))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
