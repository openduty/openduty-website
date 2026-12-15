"use client";
import { useState, useEffect } from "react";
import { readShared, summarize } from "./shared-report.mjs";
import { track } from "../track";
import catalog from "./catalog.json";

type Values = Record<string, string | number>;
const format = (data: Values) =>
  Object.entries(data)
    .map(
      ([name, value]) =>
        name
          .replace(/([a-z])([A-Z])/g, "$1 $2")
          .replace(/^./, (s) => s.toUpperCase()) +
        "   " +
        value,
    )
    .join("\n");
const button =
  "cursor-pointer rounded-lg border border-line bg-white px-4 py-2 text-sm font-medium hover:text-accent";
export function Share({
  tool,
  result,
  checked,
}: {
  tool: string;
  result: object;
  checked: string;
}) {
  const [domain, setDomain] = useState(false);
  const [message, setMessage] = useState("");
  const data = summarize(result, checked, domain);
  const current = catalog.find((t) => t.id === tool)!;
  if (Object.keys(data).length < 2) return null;
  const text =
    "OpenDuty · " + current.title + " · Unverified snapshot\n" + format(data);
  async function copy() {
    const link =
      location.origin +
      "/tools/" +
      current.slug +
      "#report=" +
      encodeURIComponent(JSON.stringify(data));
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Link copied");
      track("export", tool);
    } catch {
      setMessage(link);
    }
  }
  return (
    <details className="mt-6 rounded-xl bg-sand p-5">
      <summary className="cursor-pointer font-semibold">
        Share a diagnostic summary
      </summary>
      <p className="my-3 text-sm text-muted">
        Anyone with the link can read and edit this snapshot. Only the fields
        below are included. The report stays in the URL fragment and can appear
        in browser history.
      </p>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={domain}
          onChange={(e) => {
            setDomain(e.target.checked);
            setMessage("");
          }}
        />
        Include the public domain
      </label>
      <pre className="my-4 rounded-lg bg-white p-3 text-sm leading-6 whitespace-pre-wrap wrap-anywhere">
        {text}
      </pre>
      <div className="flex flex-wrap gap-3">
        <button className={button} onClick={copy}>
          Copy report link
        </button>
        <a
          className={button}
          onClick={() => track("export", tool)}
          download={current.slug + ".txt"}
          href={"data:text/plain;charset=utf-8," + encodeURIComponent(text)}
        >
          Download text
        </a>
      </div>
      <p className="mt-2 text-sm wrap-anywhere" role="status">
        {message}
      </p>
    </details>
  );
}
export function Received() {
  const [snapshot, setSnapshot] = useState<Values | null>(null);
  useEffect(() => {
    function update() {
      setSnapshot(readShared(location.hash));
    }
    const frame = requestAnimationFrame(update);
    window.addEventListener("hashchange", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", update);
    };
  }, []);
  if (!snapshot) return null;
  return (
    <aside className="mb-6 rounded-xl border border-line bg-sand p-5">
      <h2 className="font-semibold">Shared snapshot · unverified</h2>
      <p className="my-2 text-sm text-muted">
        The sender can edit these values. Run your own check below for current
        results.
      </p>
      <pre className="text-sm leading-6 whitespace-pre-wrap wrap-anywhere">
        {format(snapshot)}
      </pre>
      <a href="#" className="mt-3 inline-block text-sm font-medium text-accent">
        Dismiss snapshot
      </a>
    </aside>
  );
}
