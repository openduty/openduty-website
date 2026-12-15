"use client";
import { useState, useEffect } from "react";
import { postmortem, snapshot, states } from "./planning.mjs";

import { track, useGeneratorMetrics } from "../track";
import options from "./options.json";
import { Download, Copy, Plus } from "lucide-react";

const primary =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-accent px-4 py-3 text-sm font-medium text-white hover:bg-accent-dark";
const secondary =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-line bg-white px-4 py-3 text-sm font-medium hover:text-accent";
const control =
  "mt-1.5 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-3 font-normal outline-accent";
const sample = {
  title: "Checkout latency",
  service: "Payments",
  severity: "SEV-2",
  started: "2026-03-10T12:00Z",
  acknowledged: "2026-03-10T12:04Z",
  resolved: "2026-03-10T12:23Z",
  summary: "We rolled back a change to the checkout service.",
  impact: "Some customers waited up to 30 seconds to pay.",
  timeline: "2026-03-10T12:15Z Rollback started",
  responders: "Alex",
  cause: "The new release exhausted the database connection pool.",
  well: "The rollback restored normal response times.",
  wrong: "Staging traffic did not reproduce peak load.",
  actions: "Add a peak load test | Alex | 2026-03-17",
  audience: "Internal",
};
type Draft = Record<string, string>;
function save(name: string, text: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([text], {
      type: name.endsWith("html")
        ? "text/html;charset=utf-8"
        : name.endsWith("json")
          ? "application/json"
          : "text/markdown;charset=utf-8",
    }),
  );
  track("export", name.endsWith(".md") ? "postmortem" : "statuspage");
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
function CopyText({ value }: { value: string }) {
  const [label, set] = useState("Copy");
  return (
    <button
      className={secondary}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          track("export", "postmortem");
          set("Copied");
        } catch {
          set("Select text to copy");
        }
        setTimeout(() => set("Copy"), 2000);
      }}
    >
      <Copy size={15} />
      {label}
    </button>
  );
}
function Field({
  label,
  value,
  update,
  multi = false,
  kind = "text",
  placeholder = "",
}: {
  label: string;
  value: string;
  update: (value: string) => void;
  multi?: boolean;
  kind?: string;
  placeholder?: string;
}) {
  const attrs = {
    className: control,
    value,
    placeholder,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      update(e.target.value),
  };
  return (
    <label className="block min-w-0 text-sm font-medium">
      {label}
      {multi ? (
        <textarea {...attrs} rows={3} />
      ) : (
        <input {...attrs} type={kind} min={kind === "number" ? 0 : undefined} />
      )}
    </label>
  );
}

function preview(
  data: Draft,
  status: boolean,
): {
  error?: string;
  markdown?: string;
  snapshot?: ReturnType<typeof snapshot>;
} {
  try {
    if (status)
      return {
        snapshot: snapshot({
          title: data.title,
          updated: data.updated,
          components: data.components,
          maintenance: data.maintenance,
          updates: data.updates,
        }),
      };
    return postmortem(data);
  } catch (e) {
    return { error: (e as Error).message };
  }
}
export function Generator({ status }: { status: boolean }) {
  const [data, set] = useState<Draft>(
    status
      ? {
          title: "Service status",
          components: "API | Operational\nDashboard | Operational",
        }
      : { audience: "Public" },
  );
  const update = (key: string, value: string) =>
    set((d) => ({ ...d, [key]: value }));
  useEffect(() => {
    if (!status) return;
    const frame = requestAnimationFrame(() => {
      const updated = new Date().toISOString().slice(0, 16) + "Z";
      set((d) => (d.updated === undefined ? { ...d, updated } : d));
    });
    return () => cancelAnimationFrame(frame);
  }, [status]);
  const result = preview(data, status);
  const activity = useGeneratorMetrics(
    status ? "statuspage" : "postmortem",
    !result.error,
  );
  const internal = data.audience === "Internal";
  const rows = (data.components || "").split("\n");
  function change(i: number, name: string, state: string) {
    const next = rows.slice();
    next[i] = name.replaceAll("|", "") + " | " + state;
    update("components", next.join("\n"));
  }
  return (
    <div
      onChangeCapture={() => activity()}
      onClickCapture={(e) => {
        if (e.target instanceof Element && e.target.closest("button"))
          activity(true);
      }}
      className="grid items-start gap-6 lg:grid-cols-2"
    >
      <section className="grid min-w-0 gap-4 rounded-2xl border border-line p-5">
        <h2 className="text-xl font-semibold">
          {status ? "Public details" : "Incident details"}
        </h2>
        <p className="text-sm text-muted">
          Edits stay in this tab. Download your work before leaving.
        </p>
        {!status && (
          <div className="flex flex-wrap gap-2">
            <button className={secondary} onClick={() => set(sample)}>
              Load example
            </button>
            <button
              className={secondary}
              onClick={() => set({ audience: "Public" })}
            >
              Clear
            </button>
            <button
              className={secondary}
              onClick={() =>
                save(
                  "template.md",
                  postmortem({ audience: "Internal" }).markdown,
                )
              }
            >
              Blank template
            </button>
          </div>
        )}
        {(status ? options.statuspage : options.postmortem).map(
          ({ key, label }) => {
            if (key === "components")
              return (
                <fieldset key={key} className="grid gap-3">
                  <legend className="mb-2 text-sm font-medium">
                    Components
                  </legend>
                  {rows.map((row, i) => {
                    const [name, state] = row.split(" | ");
                    return (
                      <div
                        key={i}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <input
                          className={control + " flex-1 basis-32"}
                          aria-label={"Component " + (i + 1)}
                          value={name}
                          onChange={(e) => change(i, e.target.value, state)}
                        />
                        <select
                          className={control + " flex-1 basis-32"}
                          aria-label={"State " + (i + 1)}
                          value={state}
                          onChange={(e) => change(i, name, e.target.value)}
                        >
                          {states.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                        {rows.length > 1 && (
                          <button
                            aria-label={"Remove component " + (i + 1)}
                            className="cursor-pointer p-2 text-sm text-accent"
                            onClick={() =>
                              update(
                                "components",
                                rows.filter((_, k) => k !== i).join("\n"),
                              )
                            }
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    );
                  })}
                  <button
                    className={secondary}
                    onClick={() => change(rows.length, "", "Operational")}
                  >
                    <Plus size={16} />
                    Add component
                  </button>
                </fieldset>
              );
            if (key === "audience")
              return (
                <label key={key} className="text-sm font-medium">
                  {label}
                  <select
                    className={control}
                    value={data.audience}
                    onChange={(e) => update(key, e.target.value)}
                  >
                    <option>Public</option>
                    <option>Internal</option>
                  </select>
                </label>
              );
            if (
              !internal &&
              [
                "responders",
                "cause",
                "well",
                "wrong",
                "notes",
                "actions",
                "timeline",
              ].includes(key)
            )
              return null;
            const date = label.endsWith("(UTC)");
            return (
              <Field
                key={key}
                label={label}
                kind={date ? "datetime-local" : "text"}
                value={date ? data[key]?.slice(0, 16) || "" : data[key] || ""}
                update={(v) => update(key, date && v ? v + "Z" : v)}
                multi={!date && !["service", "severity", "title"].includes(key)}
                placeholder={
                  key === "timeline" ? "2026-03-10T12:15Z Rollback started" : ""
                }
              />
            );
          },
        )}
      </section>
      <section className="min-w-0 rounded-2xl bg-sand p-5 lg:sticky lg:top-6">
        <h2 className="text-xl font-semibold">
          {status ? "Static snapshot" : data.audience + " Markdown"}
        </h2>
        <p className="my-3 text-sm leading-6 text-muted">
          {status
            ? "Review every field before publishing. This page won’t poll services or update itself."
            : internal
              ? "Includes private notes and responder names. Switch to Public before sharing."
              : "Only the overview, impact and milestone dates are included. Check the text for private details."}
        </p>
        {result.error && <p role="alert">{result.error}</p>}
        {result.snapshot && (
          <>
            <iframe
              className="h-[44vh] w-full rounded-lg bg-white"
              sandbox=""
              title="Status preview"
              srcDoc={result.snapshot.html}
            />
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                className={primary}
                onClick={() => save("index.html", result.snapshot!.html)}
              >
                <Download size={16} />
                Download HTML
              </button>
              <button
                className={secondary}
                onClick={() =>
                  save(
                    "status.json",
                    JSON.stringify(result.snapshot!.page, null, 2),
                  )
                }
              >
                Download JSON
              </button>
            </div>
            <p className="mt-5 text-sm leading-6">
              Open index.html offline to check the snapshot. Upload it to the
              root of your static host, verify the public URL and replace the
              file after each update.
            </p>
          </>
        )}
        {result.markdown && (
          <>
            <pre className="max-h-[50vh] overflow-auto rounded-lg bg-white p-4 text-sm leading-6 whitespace-pre-wrap wrap-anywhere">
              {result.markdown}
            </pre>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                className={primary}
                onClick={() => save("postmortem.md", result.markdown!)}
              >
                <Download size={16} />
                Download Markdown
              </button>
              <CopyText value={result.markdown} />
            </div>
          </>
        )}
      </section>
    </div>
  );
}
