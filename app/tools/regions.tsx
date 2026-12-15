"use client";
import { useEffect, useState } from "react";

type Location = { id: string; typedDNS: boolean };
export function Regions({ dns, clear }: { dns: boolean; clear: () => void }) {
  const [locations, setLocations] = useState<Location[]>([]);
  const [ids, setIds] = useState<string[]>([]);
  const [resolver, setResolver] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/tools/locations", { signal: abort.signal })
      .then((response) => response.json())
      .then((data) => {
        if (Array.isArray(data.locations)) setLocations(data.locations);
      })
      .catch(() => {});
    return () => abort.abort();
  }, []);
  if (!locations.length)
    return (
      <p className="mb-5 text-sm text-muted">
        {dns
          ? "This check compares two resolvers from one location."
          : "This check uses a single browser location."}{" "}
        Regional probes are currently unavailable.
      </p>
    );
  return (
    <fieldset className="mb-5">
      <legend className="font-medium">Compare regions</legend>
      <p className="my-2 text-sm text-muted">
        Leave all unchecked for the standard test. Each selected region counts
        as one request.
      </p>
      <div className="flex flex-wrap gap-3">
        {locations.map((p) => (
          <label
            key={p.id}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-line p-3 text-sm capitalize has-checked:bg-blue-50"
          >
            <input
              type="checkbox"
              name="regions"
              value={p.id}
              checked={ids.includes(p.id)}
              onChange={(e) => {
                setIds(
                  e.target.checked
                    ? [...ids, p.id]
                    : ids.filter((x) => x !== p.id),
                );
                setResolver("");
                clear();
              }}
            />
            {p.id.replaceAll("-", " ")}
          </label>
        ))}
      </div>
      {dns &&
        ids.length > 0 &&
        (locations.every((p) => !ids.includes(p.id) || p.typedDNS) ? (
          <div className="mt-4 flex flex-wrap gap-3">
            <label>
              Resolver{" "}
              <select
                name="resolver"
                className="rounded-lg border border-line p-2"
                value={resolver}
                onChange={(e) => {
                  setResolver(e.target.value);
                  clear();
                }}
              >
                <option value="">System (A + AAAA)</option>
                <option value="cloudflare">Cloudflare</option>
                <option value="google">Google</option>
              </select>
            </label>
            {resolver && (
              <label>
                Record{" "}
                <select
                  className="rounded-lg border border-line p-2"
                  name="record"
                  onChange={clear}
                >
                  <option>A</option>
                  <option>AAAA</option>
                  <option>CNAME</option>
                </select>
              </label>
            )}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">
            Selected probes compare A and AAAA using their system resolvers.
          </p>
        ))}
    </fieldset>
  );
}
