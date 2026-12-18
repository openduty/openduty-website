"use client";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { Check, ChevronDown } from "lucide-react";

type Kind = "secret" | "paste" | "file";
const MB = 1024 * 1024;
const config = {
  secret: {
    max: 64 * 1024,
    label: "Secret",
    ttl: [["1 hour", 3600], ["1 day", 86400], ["7 days", 604800]],
    ttlDefault: 86400,
  },
  paste: {
    max: 512 * 1024,
    label: "Text",
    ttl: [["1 hour", 3600], ["1 day", 86400], ["7 days", 604800], ["30 days", 2592000]],
    ttlDefault: 86400,
  },
  file: {
    max: 10 * MB,
    label: "File",
    ttl: [["1 hour", 3600], ["1 day", 86400], ["7 days", 604800]],
    ttlDefault: 86400,
  },
} as const;

const b64 = (u: Uint8Array) =>
  btoa(String.fromCharCode(...u)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const unb64 = (s: string) =>
  Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));

async function encrypt(kind: Kind, body: Uint8Array, extra: Uint8Array, name = "", type = "") {
  const header = new TextEncoder().encode(JSON.stringify({ kind, name, type }));
  const plain = new Uint8Array(4 + header.length + body.length);
  new DataView(plain.buffer).setUint32(0, header.length);
  plain.set(header, 4);
  plain.set(body, 4 + header.length);
  const seed = new Uint8Array(32 + extra.length);
  seed.set(crypto.getRandomValues(new Uint8Array(32)));
  seed.set(extra, 32);
  const raw = new Uint8Array(await crypto.subtle.digest("SHA-256", seed));
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain),
  );
  const out = new Uint8Array(12 + sealed.length);
  out.set(iv);
  out.set(sealed, 12);
  return { out, key: b64(raw) };
}

async function decrypt(data: Uint8Array, keyText: string) {
  const key = await crypto.subtle.importKey("raw", unb64(keyText), "AES-GCM", false, ["decrypt"]);
  const plain = new Uint8Array(
    await crypto.subtle.decrypt({ name: "AES-GCM", iv: data.slice(0, 12) }, key, data.slice(12)),
  );
  const length = new DataView(plain.buffer).getUint32(0);
  const header = JSON.parse(new TextDecoder().decode(plain.slice(4, 4 + length)));
  return { header, body: plain.slice(4 + length) };
}

const safeName = (name: string) =>
  name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(0, 100) || "download";
const input = "w-full rounded-lg border border-line p-3";
const primary =
  "cursor-pointer rounded-lg bg-accent px-5 py-3 font-medium text-white hover:bg-accent-dark disabled:opacity-60";

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  options: readonly (readonly [string, number])[];
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const selected = Math.max(0, options.findIndex(([, v]) => v === value));
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    addEventListener("pointerdown", close);
    return () => removeEventListener("pointerdown", close);
  }, [open]);
  const choose = (i: number) => {
    onChange(options[i][1]);
    setOpen(false);
  };
  const toggle = () => {
    setActive(selected);
    setOpen(!open);
  };
  return (
    <div ref={root} className="relative flex flex-col gap-1.5 text-sm font-medium">
      <span id={id}>{label}</span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={id}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          else if (["ArrowDown", "ArrowUp"].includes(e.key)) {
            e.preventDefault();
            if (!open) return toggle();
            setActive((i) =>
              Math.min(options.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1))),
            );
          } else if (open && e.key === "Enter") {
            e.preventDefault();
            choose(active);
          }
        }}
        className="flex min-w-44 cursor-pointer items-center justify-between gap-6 rounded-xl border border-line bg-white py-3 pr-3.5 pl-4 text-left text-base font-normal outline-none transition-colors hover:border-accent/50 focus-visible:border-accent focus-visible:ring-4 focus-visible:ring-accent/15 aria-expanded:border-accent aria-expanded:ring-4 aria-expanded:ring-accent/15"
      >
        {options[selected][0]}
        <ChevronDown
          aria-hidden
          size={16}
          className={"text-muted transition-transform " + (open ? "rotate-180" : "")}
        />
      </button>
      {open && (
        <ul
          role="listbox"
          aria-labelledby={id}
          className="absolute top-full left-0 z-10 mt-2 w-full min-w-44 rounded-xl border border-line bg-white p-1.5 shadow-lg shadow-ink/10"
        >
          {options.map(([name, v], i) => (
            <li
              key={v}
              role="option"
              aria-selected={v === value}
              onPointerEnter={() => setActive(i)}
              onClick={() => choose(i)}
              className={
                "flex cursor-pointer items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-base font-normal " +
                (i === active ? "bg-accent/10 text-accent " : "") +
                (v === value ? "font-medium" : "")
              }
            >
              {name}
              {v === value && <Check aria-hidden size={16} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Vault({ kind }: { kind: Kind }) {
  const hash = useSyncExternalStore(
    (notify) => {
      addEventListener("hashchange", notify);
      return () => removeEventListener("hashchange", notify);
    },
    () => location.hash.slice(1),
    () => null,
  );
  if (hash === null) return null;
  return /^[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}$/.test(hash) ? (
    <Open kind={kind} hash={hash} />
  ) : (
    <Create kind={kind} />
  );
}

function Create({ kind }: { kind: Kind }) {
  const c = config[kind];
  const [text, setText] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const [ttl, setTtl] = useState<number>(c.ttlDefault);
  const [views, setViews] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState("");
  const [expires, setExpires] = useState(0);
  const [step, setStep] = useState<"form" | "entropy">("form");
  const [picked, setPicked] = useState<File | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (kind === "file") {
      const f = file.current?.files?.[0] ?? picked;
      if (!f) return setError("Choose a file.");
      if (f.size > c.max) return setError("Files can be at most 10 MB.");
      setPicked(f);
    } else {
      const size = new TextEncoder().encode(text).length;
      if (!size) return setError("Enter some text.");
      if (size > c.max)
        return setError(`Text can be at most ${c.max / 1024} KB.`);
    }
    setStep("entropy");
  }

  async function finish(extra: Uint8Array) {
    setStep("form");
    setBusy(true);
    try {
      let body: Uint8Array, name = "", type = "";
      if (kind === "file") {
        if (!picked) throw Error("Choose a file.");
        body = new Uint8Array(await picked.arrayBuffer());
        name = picked.name;
        type = picked.type;
      } else body = new TextEncoder().encode(text);
      const { out, key } = await encrypt(kind, body, extra, name, type);
      const response = await fetch(`/api/share?kind=${kind}&ttl=${ttl}&views=${views}`, {
        method: "POST",
        body: out as BodyInit,
        headers: { "Content-Type": "application/octet-stream" },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok)
        throw Error(data.error ?? "Upload failed. The sharing service is not available here, please try again.");
      setLink(`${location.origin}${location.pathname}#${data.id}.${key}`);
      setExpires(data.expires);
      setText("");
      setPicked(null);
      if (file.current) file.current.value = "";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  if (link)
    return (
      <div className="space-y-4" role="status">
        <p className="font-medium">Your link is ready.</p>
        <input readOnly aria-label="Link" className={input + " font-mono text-sm"} value={link} onFocus={(e) => e.target.select()} />
        <div className="flex flex-wrap gap-3">
          <button className={primary} onClick={() => navigator.clipboard?.writeText(link)}>Copy link</button>
          <button className="cursor-pointer rounded-lg border border-line px-5 py-3" onClick={() => setLink("")}>Create another</button>
        </div>
        <p className="text-sm text-muted">
          Expires {new Date(expires).toUTCString()}.
          {views === 1 ? " It can be opened once." : views === 0 ? " It can be opened until it expires." : ` It can be opened ${views} times.`}{" "}
          The decryption key is in the part of the link after #, which is never
          sent to our server. Anyone with the whole link can open it, and we
          cannot recover it if you lose the link.
        </p>
      </div>
    );

  if (step === "entropy")
    return <EntropyPad onDone={finish} onCancel={() => setStep("form")} />;

  return (
    <form onSubmit={submit} className="space-y-5">
      {kind === "file" ? (
        <label className="block">
          <span className="font-medium">File (up to 10 MB)</span>
          <input
            ref={file}
            type="file"
            required
            className={
              input +
              " mt-2 cursor-pointer bg-white text-sm text-muted file:mr-4 file:cursor-pointer file:rounded-md file:border-0 file:bg-accent file:px-4 file:py-2.5 file:text-sm file:font-medium file:text-white hover:file:bg-accent-dark focus-visible:border-accent focus-visible:ring-4 focus-visible:ring-accent/15 outline-none"
            }
          />
        </label>
      ) : (
        <label className="block">
          <span className="font-medium">{c.label}</span>
          <textarea
            required
            rows={kind === "secret" ? 5 : 12}
            maxLength={c.max}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className={input + " mt-2 font-mono text-sm"}
            autoComplete="off"
            spellCheck={false}
          />
        </label>
      )}
      <div className="flex flex-wrap items-end gap-5">
        <Select label="Expires after" value={ttl} onChange={setTtl} options={c.ttl} />
        {kind === "paste" && (
          <label className="flex items-center gap-2 py-3">
            <input type="checkbox" checked={views === 0} onChange={(e) => setViews(e.target.checked ? 0 : 1)} />
            Allow many views until it expires
          </label>
        )}
        {kind === "file" && (
          <Select
            label="Downloads"
            value={views}
            onChange={setViews}
            options={[["1", 1], ["3", 3], ["10", 10]]}
          />
        )}
      </div>
      <button className={primary} disabled={busy}>
        {busy ? "Encrypting…" : "Encrypt and create link"}
      </button>
      {error && <p role="alert" className="font-medium text-red-700">{error}</p>}
      <p className="text-sm text-muted">
        Your browser encrypts the {kind === "file" ? "file" : "text"} before
        upload. We store only the encrypted data, and we do not see the key.
        {kind === "paste" && views === 1 && " This text can be opened once."}
      </p>
    </form>
  );
}

const SAMPLES = 80;

function EntropyPad({
  onDone,
  onCancel,
}: {
  onDone: (extra: Uint8Array) => void;
  onCancel: () => void;
}) {
  const samples = useRef<number[]>([]);
  const last = useRef<[number, number] | null>(null);
  const [dots, setDots] = useState<[number, number][]>([]);
  const [count, setCount] = useState(0);

  async function move(e: React.PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    if (last.current && Math.hypot(x - last.current[0], y - last.current[1]) < 6) return;
    last.current = [x, y];
    if (samples.current.length >= SAMPLES * 3) return;
    samples.current.push(x, y, performance.now());
    setDots((d) => [...d.slice(-60), [x, y]]);
    setCount(samples.current.length / 3);
    if (samples.current.length >= SAMPLES * 3) {
      const digest = await crypto.subtle.digest("SHA-256", new Float64Array(samples.current));
      onDone(new Uint8Array(digest));
    }
  }

  return (
    <div className="space-y-4">
      <p className="font-medium">Move your mouse or finger around inside the square.</p>
      <p className="text-sm text-muted">
        Your browser already makes strong random keys. Your movements are mixed
        in as extra randomness, are used once and are never uploaded.
      </p>
      <div
        role="img"
        aria-label="Randomness pad"
        onPointerMove={move}
        className="relative size-72 max-w-full touch-none cursor-crosshair overflow-hidden rounded-xl border border-line bg-sand"
      >
        {dots.map(([x, y], i) => (
          <span
            key={i}
            className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent"
            style={{ left: x, top: y, opacity: 0.2 + (i / dots.length) * 0.8 }}
          />
        ))}
      </div>
      <div
        role="progressbar"
        aria-label="Randomness collected"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round((count / SAMPLES) * 100)}
        className="h-2 w-72 max-w-full overflow-hidden rounded-full bg-sand"
      >
        <div className="h-full bg-accent transition-[width]" style={{ width: (count / SAMPLES) * 100 + "%" }} />
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="cursor-pointer rounded-lg border border-line px-5 py-3" onClick={() => onDone(new Uint8Array(0))}>
          Skip
        </button>
        <button type="button" className="cursor-pointer rounded-lg px-5 py-3 text-muted hover:text-ink" onClick={onCancel}>
          Back
        </button>
      </div>
    </div>
  );
}

function Open({ kind, hash }: { kind: Kind; hash: string }) {
  const [id, key] = hash.split(".");
  const [state, setState] = useState<"loading" | "ready" | "gone" | "done" | "failed">("loading");
  const [info, setInfo] = useState<{ views: number; expires: number; size: number; kind: Kind } | null>(null);
  const [text, setText] = useState("");
  const [download, setDownload] = useState<{ url: string; name: string } | null>(null);

  useEffect(() => {
    fetch(`/api/share/${id}/meta`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((m) => { setInfo(m); setState("ready"); })
      .catch(() => setState("gone"));
  }, [id]);
  useEffect(() => () => { if (download) URL.revokeObjectURL(download.url); }, [download]);

  async function reveal() {
    setState("loading");
    try {
      const response = await fetch(`/api/share/${id}/open`, { method: "POST" });
      if (!response.ok) return setState("gone");
      history.replaceState(null, "", location.pathname);
      const { header, body } = await decrypt(new Uint8Array(await response.arrayBuffer()), key);
      if (header.kind === "file") {
        const name = safeName(String(header.name));
        setDownload({ url: URL.createObjectURL(new Blob([body as BlobPart], { type: "application/octet-stream" })), name });
      } else setText(new TextDecoder().decode(body));
      setState("done");
    } catch {
      setState("failed");
    }
  }

  if (state === "loading") return <p role="status">Loading…</p>;
  if (state === "gone")
    return <p role="alert" className="font-medium">This link has expired or was already used.</p>;
  if (state === "failed")
    return <p role="alert" className="font-medium">This item could not be decrypted. Check that the link is complete.</p>;
  if (state === "done")
    return download ? (
      <div className="space-y-3" role="status">
        <a href={download.url} download={download.name} className={primary + " inline-block"}>Download {download.name}</a>
        <p className="text-sm text-muted">Only open files from people you trust. We cannot scan encrypted files.</p>
      </div>
    ) : (
      <div className="space-y-3">
        <textarea readOnly aria-label="Decrypted text" rows={kind === "secret" ? 5 : 14} value={text} className={input + " font-mono text-sm"} />
        <button className={primary} onClick={() => navigator.clipboard?.writeText(text)}>Copy</button>
        <p className="text-sm text-muted">Copy it now: closing this page may delete it for good.</p>
      </div>
    );
  return (
    <div className="space-y-4">
      <p>
        {info?.views === 1
          ? "This can be opened once. Opening it deletes it."
          : info?.views
            ? `${info.views} views left.`
            : "This can be opened until it expires."}{" "}
        Expires {info && new Date(info.expires).toUTCString()}.
      </p>
      <button className={primary} onClick={reveal}>
        {info?.kind === "file" ? "Decrypt and prepare download" : "Reveal"}
      </button>
    </div>
  );
}
