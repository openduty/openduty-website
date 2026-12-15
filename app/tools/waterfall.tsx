import { useState } from "react";

type Resource = {
  name: string;
  type: string;
  status?: number;
  bytes: number;
  start: number;
  wait?: number;
  duration: number;
  state: string;
};
export type SpeedReport = {
  rows: Resource[];
  partial: boolean;
  loadMs: number | null;
  elapsedMs: number;
};

function size(bytes: number) {
  return bytes < 1024
    ? bytes + " B"
    : bytes < 1048576
      ? (bytes / 1024).toFixed(1) + " KiB"
      : (bytes / 1048576).toFixed(2) + " MiB";
}

export function Waterfall({ speed }: { speed: SpeedReport }) {
  const [sort, setSort] = useState("start");
  const [type, setType] = useState("All");
  const { rows, loadMs, partial, elapsedMs } = speed;
  const scale = Math.max(elapsedMs, 1);
  const resources = rows.filter((row) => type === "All" || type === row.type);
  if (sort === "duration") resources.sort((a, b) => b.duration - a.duration);
  if (sort === "bytes") resources.sort((a, b) => b.bytes - a.bytes);
  const longest = rows
    .filter((r) => r.state === "Complete")
    .sort((a, b) => b.duration - a.duration)[0];
  return (
    <div className="mt-5">
      <dl className="grid grid-cols-2 gap-4 rounded-xl bg-sand p-5 sm:grid-cols-4">
        {[
          ["Page load", loadMs === null ? "Incomplete" : loadMs + " ms"],
          ["Requests", String(rows.length)],
          ["Transferred", size(rows.reduce((sum, r) => sum + r.bytes, 0))],
          [
            "HTTP status",
            String(rows.findLast((r) => r.type === "Document")?.status ?? "—"),
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {partial && (
        <p className="mt-4 text-sm">
          Partial results. The browser reached a test limit before it could
          finish.
        </p>
      )}
      {longest && (
        <p className="mt-5 text-sm wrap-anywhere">
          <strong>Longest completed request</strong> · {longest.duration} ms ·{" "}
          {longest.name}
        </p>
      )}
      <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
        <h4 className="font-semibold">Request waterfall</h4>
        <div className="flex flex-wrap gap-2 text-sm">
          <select
            aria-label="Filter by resource type"
            className="rounded-lg border border-line bg-white p-2"
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            <option value="All">All types</option>
            {[...new Set(rows.map((r) => r.type))].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select
            aria-label="Sort requests"
            className="rounded-lg border border-line bg-white p-2"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="start">Start time</option>
            <option value="duration">Slowest first</option>
            <option value="bytes">Largest first</option>
          </select>
        </div>
      </div>
      <div className="my-4 flex flex-wrap items-center gap-3 text-xs text-muted">
        <span>
          <span className="inline-block size-2.5 rounded-sm bg-blue-300" />{" "}
          Waiting for headers
        </span>
        <span>
          <span className="inline-block size-2.5 rounded-sm bg-accent" />{" "}
          Download
        </span>
        <span>
          <span className="inline-block size-2.5 rounded-sm bg-ink" /> Other
        </span>
      </div>
      <div className="max-h-[32rem] overflow-y-auto border-y border-line">
        <div className="sticky top-0 z-10 grid gap-3 border-b border-line bg-white py-2 text-xs text-muted sm:grid-cols-[40%_1fr_5rem]">
          <span className="hidden sm:block">Resource</span>
          <div className="flex justify-between">
            <span>0 ms</span>
            <span>{Math.round(scale / 2)} ms</span>
            <span>{scale} ms</span>
          </div>
          <span className="hidden text-right sm:block">Duration</span>
        </div>
        {resources.map((r, i) => {
          const wait = Math.min(r.duration, r.wait ?? 0);
          return (
            <details
              key={sort + type + i}
              className="group border-b border-line last:border-0"
            >
              <summary className="grid cursor-pointer list-none grid-cols-[1fr_auto] items-center gap-3 py-3 hover:bg-sand sm:grid-cols-[40%_1fr_5rem]">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium" title={r.name}>
                    <span className="mr-2 inline-block text-accent group-open:rotate-90">
                      ›
                    </span>
                    {r.name.split("/").pop() || r.name}
                  </div>
                  <div className="mt-1 text-xs text-muted">
                    {r.type} · {r.state === "Complete" ? r.status : r.state} ·{" "}
                    {size(r.bytes)}
                  </div>
                </div>
                <div
                  aria-hidden
                  className="relative col-span-2 row-start-2 h-3 overflow-hidden rounded-sm bg-sand sm:col-span-1 sm:row-start-auto"
                >
                  <div
                    className="absolute inset-y-0 flex min-w-[2px] overflow-hidden rounded-sm bg-ink"
                    style={{
                      left: (100 * r.start) / scale + "%",
                      width: (100 * r.duration) / scale + "%",
                    }}
                  >
                    {r.wait !== undefined && (
                      <>
                        <div
                          className="bg-blue-300"
                          style={{
                            width: (100 * wait) / Math.max(1, r.duration) + "%",
                          }}
                        />
                        <div className="flex-1 bg-accent" />
                      </>
                    )}
                  </div>
                </div>
                <div className="text-right font-mono text-xs">
                  {r.duration} ms
                </div>
              </summary>
              <div className="mb-3 rounded-lg bg-sand p-3 text-xs leading-6">
                <p className="break-all font-mono">{r.name}</p>
                <p>
                  Start {r.start} ms · {r.state} {r.status}{" "}
                  {r.wait !== undefined && (
                    <>
                      · Waiting {wait} ms · Download {r.duration - wait} ms
                    </>
                  )}
                </p>
              </div>
            </details>
          );
        })}
      </div>
      <p className="mt-3 text-xs leading-5 text-muted">
        Requests can overlap. Select a row for its path and timings. Query
        strings are hidden.
      </p>
    </div>
  );
}
