"use client";
import { useState } from "react";
import { uptimeBadge } from "./badge.mjs";
import { track, useGeneratorMetrics } from "../track";

function Snippet({ name, text }: { name: string; text: string }) {
  const [message, set] = useState("");
  return (
    <div className="mt-4">
      <div className="mb-2 flex justify-between text-sm font-medium">
        {name}
        <button
          className="cursor-pointer text-accent"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              set("Copied");
              track("export", "badge");
            } catch {
              set("Select text below");
            }
            setTimeout(() => set(""), 2000);
          }}
        >
          {message || "Copy " + name}
        </button>
      </div>
      <code className="block rounded-lg bg-sand p-3 text-sm wrap-anywhere">
        {text}
      </code>
    </div>
  );
}
export function Badge() {
  const [value, setValue] = useState("99.95");
  const [period, setPeriod] = useState("30d");
  let badge;
  try {
    badge = uptimeBadge({
      availability: value === "" ? NaN : Number(value),
      period,
    });
  } catch {}
  const image =
    badge &&
    "data:image/svg+xml;charset=utf-8," + encodeURIComponent(badge.svg);
  const activity = useGeneratorMetrics("badge", !!badge);
  return (
    <section
      onChangeCapture={() => activity()}
      onClickCapture={(e) => {
        if (e.target instanceof Element && e.target.closest("a,button"))
          activity(true);
      }}
      className="rounded-2xl border border-line p-5 sm:p-8"
    >
      <div className="grid items-start gap-6 md:grid-cols-2">
        <div className="grid gap-4 text-sm font-medium">
          <label>
            Measured uptime (%)
            <input
              type="number"
              min="0"
              max="100"
              step="0.00001"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="mt-2 block w-full rounded-lg border border-line p-3 text-base"
            />
          </label>
          <label>
            Reporting period
            <select
              className="mt-2 block w-full rounded-lg border border-line bg-white p-3 text-base"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              {["24h", "7d", "30d", "90d", "365d"].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
        </div>
        <div
          className="flex min-h-44 flex-col items-center justify-center gap-5 rounded-xl bg-sand p-4"
          aria-live="polite"
        >
          {badge ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image}
                alt={badge.label}
                width="238"
                height="28"
                className="max-w-full"
              />
              <a
                className="rounded-lg bg-accent px-4 py-3 text-sm font-medium text-white"
                download="uptime.svg"
                href={image}
                onClick={() => track("export", "badge")}
              >
                Download SVG
              </a>
            </>
          ) : (
            <p role="alert">Use 0–100 with up to five decimal places.</p>
          )}
        </div>
      </div>
      <p className="my-5 text-sm leading-6 text-muted">
        The badge displays the value you enter. Include your measurement dates
        and source next to it. Update the embed when the reporting period
        changes.
      </p>
      {badge && (
        <>
          <Snippet name="Markdown" text={badge.markdown} />
          <Snippet name="HTML" text={badge.html} />
        </>
      )}
    </section>
  );
}
