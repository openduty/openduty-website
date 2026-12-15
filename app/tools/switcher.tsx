"use client";
import { useRouter } from "next/navigation";
import catalog from "./catalog.json";

export function Switcher({ slug }: { slug: string }) {
  const router = useRouter();
  return (
    <select
      aria-label="Switch tool"
      className="min-w-0 max-w-full cursor-pointer rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
      value=""
      onChange={(event) => router.push("/tools/" + event.target.value)}
    >
      <option disabled value="">
        Switch tool
      </option>
      {[...new Set(catalog.map((t) => t.group))].map((group) => (
        <optgroup label={group} key={group}>
          {catalog
            .filter((t) => t.group === group)
            .map((t) => (
              <option disabled={slug === t.slug} key={t.id} value={t.slug}>
                {t.title}
              </option>
            ))}
        </optgroup>
      ))}
    </select>
  );
}
