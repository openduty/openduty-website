import { regionName } from "./regions";

type Values = Record<string, string | number>;
export type Summary = {
  metrics: Values;
  entries?: Values[];
  note?: string;
  image?: string;
};
function human(key: string) {
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (s) => s.toUpperCase())
    .replace(/ Ms$/, " (ms)")
    .replace(/^Http /, "HTTP ")
    .replace(/^Dns /, "DNS ");
}
export function SummaryView({ data }: { data: Summary }) {
  const { metrics, entries, note, image } = data;
  const regional = !!entries?.[0]?.region;
  return (
    <section
      aria-label="Test results"
      className="mt-7 border-t border-line pt-5"
    >
      <dl className="grid gap-5 rounded-xl bg-sand p-5 sm:grid-cols-2 lg:grid-cols-3">
        {Object.entries(metrics)
          .filter(([key]) => !regional || key !== "comparison")
          .map(([k, v]) => (
            <div key={k}>
              <dt className="text-sm text-muted">{human(k)}</dt>
              <dd className="mt-1 text-lg font-semibold wrap-anywhere tabular-nums">
                {v}
              </dd>
            </div>
          ))}
      </dl>
      {image && (
        <div className="mt-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={"data:image/jpeg;base64," + image}
            alt="Captured website viewport"
            className="mx-auto max-w-full rounded-lg border border-line"
          />
        </div>
      )}
      {regional && entries ? (
        <div className="mt-5 grid items-start gap-4 md:grid-cols-2 lg:grid-cols-3">
          {entries.map(({ region, outcome, ...fields }) => (
            <article
              key={region}
              className="min-w-0 rounded-xl border border-line p-4"
            >
              <h3 className="font-semibold capitalize wrap-anywhere">
                {regionName(String(region))}
              </h3>
              <p className="mb-4 text-sm font-medium text-accent">{outcome}</p>
              <dl className="space-y-3">
                {Object.entries(fields)
                  .filter(([, v]) => v !== "—")
                  .map(([key, v]) => (
                    <div key={key}>
                      <dt className="text-xs text-muted">{human(key)}</dt>
                      <dd className="text-sm wrap-anywhere tabular-nums">
                        {v}
                      </dd>
                    </div>
                  ))}
              </dl>
            </article>
          ))}
        </div>
      ) : (
        entries &&
        entries.length > 0 && (
          <div className="mt-5 max-h-96 overflow-auto">
            <table className="w-full min-w-[380px] text-left text-sm">
              <thead className="sticky top-0 bg-white">
                <tr>
                  {Object.keys(entries[0]).map((k) => (
                    <th key={k} className="px-2 py-3">
                      {human(k)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {entries.map((row, i) => (
                  <tr key={i} className="border-t border-line">
                    {Object.values(row).map((value, j) => (
                      <td
                        key={j}
                        className="max-w-md px-2 py-3 wrap-anywhere tabular-nums"
                      >
                        {value}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
      {note && !regional && (
        <p className="mt-4 text-sm leading-6 text-muted">{note}</p>
      )}
    </section>
  );
}
