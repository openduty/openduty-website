"use client";

import { useState, type FormEvent } from "react";
import {
  Activity,
  ArrowRight,
  Gauge,
  Globe,
  LoaderCircle,
  LockKeyhole,
  Network,
  FileCode2,
} from "lucide-react";
import { Share, Received } from "./share";
import { privateMode, track } from "../track";
import { Regions } from "./regions";
import { Waterfall, type SpeedReport } from "./waterfall";
import resolvers from "./resolvers.json";
import catalog from "./catalog.json";
import options from "./options.json";
import { SummaryView, type Summary } from "./report";
import { APP } from "../site";

const tests = [
  {
    id: "speed",
    label: "Website speed",
    icon: Gauge,
    hint: "Load the homepage in Chrome and compare request timings for HTML, images, fonts, scripts and more.",
  },
  {
    id: "uptime",
    label: "Is it down?",
    icon: Activity,
    hint: "See whether the homepage responds from one location right now. A single failure can be regional.",
  },
  {
    id: "tls",
    label: "SSL / TLS",
    icon: LockKeyhole,
    hint: "See the certificate served by this domain, who issued it and when it expires. Dates are shown in UTC.",
  },
  {
    id: "dns",
    label: "DNS lookup",
    icon: Network,
    hint: "Look up public IPv4 and IPv6 records with your selected nameserver and see how long each answer can stay cached.",
  },
  {
    id: "http",
    label: "HTTP status",
    icon: FileCode2,
    hint: "Read the first HTTPS status code and selected response headers. Redirects are not followed.",
  },
] as const;

type Certificate = {
  names: string[];
  subject: string;
  issuer: string;
  protocol: string;
  validFrom: string;
  validTo: string;
  checkedAt: string;
};

function CertificateView({ cert }: { cert: Certificate }) {
  const start = Date.parse(cert.validFrom);
  const end = Date.parse(cert.validTo);
  const now = Date.parse(cert.checkedAt);
  const days = Math.floor((end - now) / 86400000);
  const remaining =
    now < start
      ? "Not yet valid"
      : now >= end
        ? "Expired"
        : days === 0
          ? "Expires in under 24 hours"
          : `${days} full day${days === 1 ? "" : "s"} remaining`;
  const elapsed = Math.min(
    100,
    Math.max(0, (100 * (now - start)) / (end - start)),
  );
  return (
    <div className="mt-5">
      <dl className="grid gap-5 sm:grid-cols-3">
        {[
          ["Issued to", cert.subject],
          ["Issued by", cert.issuer],
          ["Protocol", cert.protocol],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mt-1 font-semibold wrap-anywhere">
              {value || "Unavailable"}
            </dd>
          </div>
        ))}
      </dl>
      {cert.names.length > 0 && (
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-medium text-accent">
            Covered names ({cert.names.length})
          </summary>
          <ul className="mt-2 max-h-40 overflow-auto font-mono text-muted">
            {cert.names.map((name, i) => (
              <li className="break-all" key={i}>
                {name}
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="mt-6 rounded-xl bg-sand p-5">
        <p className="flex items-center gap-2 font-semibold text-accent">
          <LockKeyhole size={17} />
          {remaining}
        </p>
        <div className="my-4 h-2 overflow-hidden rounded-full bg-blue-100">
          <div className="h-full bg-accent" style={{ width: elapsed + "%" }} />
        </div>
        <dl className="grid gap-4 sm:grid-cols-2">
          {[
            ["Valid from", cert.validFrom],
            ["Valid until", cert.validTo],
          ].map(([label, date]) => (
            <div key={label} className="sm:last:text-right">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="mt-1 text-sm font-medium tabular-nums">
                <time dateTime={date}>
                  {new Date(date).toUTCString().slice(5, -4)} UTC
                </time>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

type Report = {
  certificate?: Certificate;
  host: string;
  status: number;
  headersMs: number;
  speed?: SpeedReport;
  headers?: Record<string, string>;
  resolver?: string;
  records?: { type: string; address: string; ttl: number }[];
};

function Results({ report, cta }: { report: Report; cta: boolean }) {
  const { status, records, headers, headersMs, speed } = report;
  const redirect = status >= 300 && status < 400;
  const title = speed
    ? "Website speed"
    : records
      ? "DNS records found"
      : report.certificate
        ? "SSL certificate"
        : redirect
          ? "Redirect returned"
          : status >= 500
            ? "Server error"
            : status >= 400
              ? "Request rejected"
              : "Website responded";
  return (
    <div className="mt-7 border-t border-line pt-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
        <span className="font-mono text-sm break-all text-muted">
          {report.host}
        </span>
      </div>
      {records && (
        <p className="mt-2 text-sm text-muted">Nameserver: {report.resolver}</p>
      )}
      {speed ? (
        <Waterfall speed={speed} />
      ) : report.certificate ? (
        <CertificateView cert={report.certificate} />
      ) : records ? (
        <ul className="mt-4 divide-y divide-line">
          {records.map((r) => (
            <li
              className="flex flex-wrap items-center gap-3 py-3 font-mono text-sm"
              key={r.address}
            >
              <b className="w-12 text-accent">{r.type}</b>
              <span className="break-all">{r.address}</span>
              <span className="ml-auto text-muted">TTL {r.ttl}s</span>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              ["HTTP status", String(status)],
              ["Headers received", headersMs + " ms"],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          {headers && (
            <dl className="mt-5 divide-y divide-line">
              {Object.entries(headers).map(([key, value]) => (
                <div
                  className="flex flex-wrap justify-between gap-2 py-2 font-mono text-sm"
                  key={key}
                >
                  <dt className="text-muted">{key}</dt>
                  <dd className="break-all">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {redirect && (
            <p className="mt-4 text-sm">
              This result covers the redirect response only. Check the
              destination domain separately.
            </p>
          )}
          {status >= 400 && (
            <p className="mt-4 text-sm">
              The server responded with an error. Some sites block automated
              requests, so check the page in your browser too.
            </p>
          )}
        </>
      )}
      {!cta && (
        <a
          href={APP}
          className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-accent hover:underline"
        >
          Set up continuous monitoring <ArrowRight size={16} />
        </a>
      )}
    </div>
  );
}

type Field = {
  key: string;
  label: string;
  value?: number;
  max?: number;
  choices?: string[];
  optional?: boolean;
  placeholder?: string;
};
const monitorCta = {
  uptime: "Monitor this URL every minute with OpenDuty",
  health: "Monitor this site every minute with OpenDuty",
  speed: "Track this page's response time with OpenDuty",
  http: "Monitor this URL every minute with OpenDuty",
  tls: "Get alerted before this certificate expires",
  domain: "Get alerted before this domain expires",
} as const;

export function Checker({ selected }: { selected?: string }) {
  const [active, setTest] = useState<(typeof tests)[number]>(tests[0]);
  const test = catalog.find((t) => t.id === selected) ?? active;
  const planning = "group" in test && test.group === "Planning";
  const fields: Field[] = options[test.id as keyof typeof options] ?? [];
  const [summary, setSummary] = useState<Summary | null>(null);
  const [resolver, setResolver] = useState("");
  const [checked, setChecked] = useState("");
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  function clear() {
    setReport(null);
    setSummary(null);
    setError("");
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = runCheck(new FormData(event.currentTarget));
    const submission = event.nativeEvent as SubmitEvent & {
      agentInvoked?: boolean;
      respondWith?: (result: Promise<unknown>) => void;
    };
    if (submission.agentInvoked) submission.respondWith?.(result);
  }
  async function runCheck(form: FormData) {
    clear();
    setBusy(true);
    try {
      const values: Record<string, string | number | string[]> = {};
      if (form.has("loadingRegions")) {
        const response = await fetch("/api/tools/locations", {
          signal: AbortSignal.timeout(5000),
        });
        const { locations } = await response.json();
        form.delete("loadingRegions");
        for (const { id } of locations) form.append("regions", id);
      }
      if (form.has("regions")) {
        values.regions = form.getAll("regions").map(String);
        form.delete("regions");
      }
      setTarget(String(form.get("site") ?? ""));
      for (const [key, value] of form.entries())
        if (value !== "")
          values[key] =
            fields.find((f) => f.key === key)?.value !== undefined
              ? Number(value)
              : String(value);
      const response = await fetch("/api/tools", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(privateMode() ? { "x-od-private": "1" } : {}),
        },
        body: JSON.stringify({ ...values, tool: test.id }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.headers.get("content-type")?.includes("application/json"))
        throw new Error();
      const data = await response.json();
      if (response.ok) {
        setChecked(new Date().toISOString());
        if (data.metrics) setSummary(data);
        else setReport(data);
      } else setError(data.error || "The check failed. Please try again.");
      return data;
    } catch {
      const error =
        "The testing service is unavailable. Please try again shortly.";
      setError(error);
      return { error };
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="rounded-2xl border border-line bg-white p-4 shadow-[0_12px_42px_#104aad0a] sm:p-8">
      {selected && !planning && test.id !== "screenshot" && <Received />}
      {!selected && (
        <div
          role="group"
          aria-label="Choose a test"
          className="flex flex-wrap gap-1.5 sm:gap-3"
        >
          {tests.map((item) => (
            <button
              type="button"
              disabled={busy}
              aria-pressed={test.id === item.id}
              key={item.id}
              onClick={() => {
                clear();
                setTest(item);
              }}
              className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2.5 text-xs font-medium text-muted hover:bg-sand aria-pressed:bg-ink aria-pressed:text-white sm:px-4 sm:text-sm"
            >
              <item.icon size={17} />
              {item.label}
            </button>
          ))}
        </div>
      )}
      <form
        key={test.id}
        inert={busy}
        {...{ toolname: "openduty_" + test.id, tooldescription: test.hint }}
        onSubmit={submit}
        className={selected ? "" : "mt-6"}
      >
        {["tls", "propagation"].includes(test.id) && (
          <Regions
            key={test.id}
            dns={test.id === "propagation"}
            clear={clear}
          />
        )}
        {fields.length > 0 && (
          <div className="mb-5 grid gap-4 sm:grid-cols-2">
            {fields.map((f) => (
              <label key={f.key} className="text-sm font-medium">
                {f.label}
                {f.choices ? (
                  <select
                    name={f.key}
                    {...{ toolparamdescription: f.label }}
                    onChange={clear}
                    className="mt-2 block w-full rounded-lg border border-line bg-white p-3"
                  >
                    {f.choices.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    name={f.key}
                    {...{ toolparamdescription: f.label }}
                    className="mt-2 block w-full rounded-lg border border-line p-3"
                    defaultValue={f.value}
                    type={f.value === undefined ? "text" : "number"}
                    required={!f.optional}
                    min={f.value === undefined ? undefined : 0}
                    max={f.max}
                    step="any"
                    placeholder={f.placeholder}
                    onChange={clear}
                  />
                )}
              </label>
            ))}
          </div>
        )}
        {test.id === "dns" && (
          <fieldset className="mb-5">
            <legend className="mb-3 text-sm font-semibold">
              Which nameserver should we use?
            </legend>
            <div className="flex flex-wrap gap-3">
              {Object.entries({
                ...resolvers,
                custom: { label: "Custom" },
              }).map(([id, { label }]) => (
                <label
                  key={id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-line px-4 py-3 text-sm font-medium has-checked:border-accent has-checked:bg-blue-50 has-checked:text-accent"
                >
                  <input
                    type="radio"
                    name="resolver"
                    {...{
                      toolparamdescription: "DNS resolver for this lookup",
                    }}
                    value={id}
                    checked={resolver === id}
                    required
                    onChange={() => {
                      setResolver(id);
                      clear();
                    }}
                    className="size-4 accent-accent"
                  />
                  {label}
                </label>
              ))}
            </div>
            {resolver === "custom" && (
              <label className="mt-4 block text-sm font-medium">
                Nameserver IP or hostname
                <input
                  required
                  name="nameserver"
                  {...{
                    toolparamdescription:
                      "Public DNS hostname or IP accepting TCP queries on port 53",
                  }}
                  maxLength={253}
                  placeholder="9.9.9.9 or dns.quad9.net"
                  autoCapitalize="none"
                  spellCheck={false}
                  onChange={clear}
                  className="mt-2 block w-full rounded-lg border border-slate-300 px-4 py-3 text-base font-normal outline-accent"
                />
                <span className="mt-2 block text-xs font-normal text-muted">
                  Use a public DNS server that accepts TCP queries on port 53.
                </span>
              </label>
            )}
          </fieldset>
        )}
        <div className="flex flex-col gap-3 sm:flex-row">
          {!planning && (
            <label className="flex min-w-0 flex-1 items-center gap-3 rounded-lg border border-slate-300 px-4 focus-within:ring-2 focus-within:ring-accent">
              <Globe className="shrink-0 text-accent" size={20} />
              <input
                name="site"
                {...{
                  toolparamdescription:
                    "Public domain to check, for example example.com",
                }}
                aria-label="Public domain"
                placeholder="example.com"
                autoCapitalize="none"
                inputMode="url"
                required
                maxLength={262}
                onChange={clear}
                spellCheck={false}
                className="w-full min-w-0 py-4 text-lg outline-none"
              />
            </label>
          )}
          <button
            disabled={busy}
            className="flex cursor-pointer items-center justify-center gap-3 rounded-lg bg-accent px-7 py-4 font-medium text-white hover:bg-accent-dark disabled:opacity-70"
          >
            {busy ? (
              <>
                Checking <LoaderCircle className="animate-spin" size={18} />
              </>
            ) : (
              <>
                {planning ? "Calculate" : "Run test"} <ArrowRight size={18} />
              </>
            )}
          </button>
        </div>
      </form>
      {!selected && (
        <p className="mt-4 text-sm leading-6 text-muted">{test.hint}</p>
      )}
      <div aria-live="polite">
        {error && (
          <p
            role="alert"
            className="mt-5 border-l-2 border-accent bg-sand p-4 text-sm"
          >
            {error}
          </p>
        )}
        {summary && <SummaryView data={summary} />}
        {report && (
          <Results report={report} cta={Object.hasOwn(monitorCta, test.id)} />
        )}
      </div>
      {target && (report || summary) && Object.hasOwn(monitorCta, test.id) && (
        <a
          href={`${APP}/checks/?target=${encodeURIComponent("https://" + target)}&source=${test.id}`}
          onClick={() => track("app", test.id)}
          className="mt-6 flex items-center justify-between gap-4 rounded-xl bg-accent px-5 py-4 font-semibold text-white hover:bg-accent-dark"
        >
          {monitorCta[test.id as keyof typeof monitorCta]}
          <ArrowRight aria-hidden size={18} />
        </a>
      )}
      {!planning && test.id !== "screenshot" && (report || summary) && (
        <Share
          key={checked}
          result={(report ?? summary)!}
          tool={test.id}
          checked={checked}
        />
      )}
    </div>
  );
}
