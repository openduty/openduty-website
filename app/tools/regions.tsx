"use client";
import { useEffect, useState } from "react";

type Location = { id: string; typedDNS: boolean };
export function Regions({ dns, clear }: { dns: boolean; clear: () => void }) {
  const [locations, setLocations] = useState<Location[] | null>(null);
  const [resolver, setResolver] = useState("");
  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/tools/locations", { signal: abort.signal })
      .then((response) => response.json())
      .then((data) => {
        setLocations(Array.isArray(data.locations) ? data.locations : []);
      })
      .catch(() => {
        if (!abort.signal.aborted) setLocations([]);
      });
    return () => abort.abort();
  }, []);
  if (!locations) return <input type="hidden" name="loadingRegions" />;
  if (!locations.length)
    return (
      <p className="mb-5 text-sm text-muted">
        Regional probes are unavailable. This will run a single check.
      </p>
    );
  return (
    <div className="mb-5 text-sm text-muted">
      Runs from{" "}
      {new Intl.ListFormat("en").format(locations.map((p) => regionName(p.id)))}
      .
      {locations.map(({ id }) => (
        <input key={id} type="hidden" name="regions" value={id} />
      ))}
      {dns && locations.every((p) => p.typedDNS) && (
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
      )}
    </div>
  );
}

export function regionName(id: string) {
  switch (id) {
    case "lon":
      return "London";
    case "nyc":
      return "New York";
    case "tyo":
      return "Tokyo";
    default:
      return id.replaceAll("-", " ");
  }
}
