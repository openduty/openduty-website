"use client";

import { useEffect, useState } from "react";
import { regionName } from "./tools/regions";

type Location = {
  id: string;
  ok: boolean;
  status?: number | null;
  ttfbMs?: number | null;
  certDays?: number | null;
  measuredAt?: string;
};

export function LiveStatus() {
  const [data, setData] = useState<Location[] | null>(null);
  useEffect(() => {
    let current: AbortController | undefined;
    async function refresh() {
      if (document.hidden) return;
      current?.abort();
      const controller = new AbortController();
      current = controller;
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch("/api/status", {
          signal: controller.signal,
        });
        if (!response.ok) throw Error();
        const { locations } = await response.json();
        if (controller === current) setData(locations);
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
    };
  }, []);

  if (!data?.length) return null;
  const latest = data
    .map((l) => l.measuredAt)
    .filter(Boolean)
    .sort()
    .at(-1);
  return (
    <section
      aria-label="Live check of openduty.com"
      className="mt-4 rounded-2xl border border-line px-6 py-5"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">
          Live: openduty.com from {data.length} locations
        </h2>
        {latest && (
          <time className="text-xs text-muted" dateTime={latest}>
            Measured {new Date(latest).toISOString().slice(11, 16)} UTC
          </time>
        )}
      </div>
      <ul className="grid gap-3 sm:grid-cols-3">
        {data.map((l) => (
          <li key={l.id} className="rounded-xl bg-sand p-4">
            <div className="flex items-center gap-2 font-medium">
              <span
                aria-hidden
                className={`size-2.5 rounded-full ${l.ok ? "bg-ok" : "bg-ink"}`}
              />
              {regionName(l.id)}
              <span className="text-sm text-muted">
                {l.ok ? "Up" : l.status ? "HTTP " + l.status : "No response"}
              </span>
            </div>
            <dl className="mt-3 flex gap-6 text-sm text-muted">
              {l.ttfbMs != null && (
                <div>
                  <dt>Response</dt>
                  <dd className="text-base font-semibold text-ink tabular-nums">
                    {l.ttfbMs} ms
                  </dd>
                </div>
              )}
              {l.certDays != null && (
                <div>
                  <dt>Certificate</dt>
                  <dd className="text-base font-semibold text-ink tabular-nums">
                    {l.certDays} days
                  </dd>
                </div>
              )}
            </dl>
          </li>
        ))}
      </ul>
    </section>
  );
}
