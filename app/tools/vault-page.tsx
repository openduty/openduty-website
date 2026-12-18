import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { JsonLd, canonical, origin } from "../seo";
import { Vault } from "./vault";

export function vaultMetadata(slug: string, title: string, hint: string) {
  return {
    ...canonical("/tools/" + slug),
    title: title + " | OpenDuty Free Tools",
    description: hint,
  };
}

export function VaultPage({
  slug,
  title,
  hint,
  kind,
}: {
  slug: string;
  title: string;
  hint: string;
  kind: "secret" | "paste" | "file";
}) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-8 sm:py-16">
      <Link href="/tools" className="flex items-center gap-2 text-sm font-medium text-accent">
        <ArrowLeft size={16} />
        All free tools
      </Link>
      <JsonLd
        value={{
          "@type": "WebApplication",
          name: title,
          description: hint,
          url: origin + "/tools/" + slug,
          applicationCategory: "SecurityApplication",
          operatingSystem: "Any",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        }}
      />
      <h1 className="tools-title">{title}</h1>
      <p className="mb-8 text-lg leading-relaxed text-muted">{hint}</p>
      <Vault kind={kind} />
      {kind !== "secret" && (
        <details className="mt-6 text-sm">
          <summary className="cursor-pointer font-medium">Share with curl</summary>
          <p className="my-3 text-muted">
            curl sends the original content over HTTPS. OpenDuty encrypts it on receipt.
            Redact sensitive logs first or use the browser form for local encryption.
          </p>
          <pre className="overflow-x-auto rounded-lg border border-line p-3"><code>{kind === "paste"
            ? "tail -n 100 app.log | curl -fsS --data-binary @- https://openduty.com/api/paste"
            : "curl -fsS --data-binary @app.log 'https://openduty.com/api/upload?name=app.log'"}</code></pre>
          <p className="mt-3 text-muted">The returned link expires after one view or 24 hours, whichever comes first.</p>
        </details>
      )}
      <p className="mt-10 border-t border-line pt-5 text-sm text-muted">
        The browser form encrypts locally with AES-256-GCM. The key stays in
        the link after #, so OpenDuty cannot read what you share or recover a
        lost link. Do not use this to share anything illegal. Items are deleted
        when they expire or reach their view limit.{" "}
        <Link className="font-medium text-accent" href="/tools">More free tools →</Link>
      </p>
    </main>
  );
}
