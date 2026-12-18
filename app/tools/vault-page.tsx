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
        <section className="mt-10 text-sm" aria-labelledby="curl">
          <h2 id="curl" className="text-xl font-semibold">
            Share from the command line
          </h2>
          <p className="my-3 text-muted">
            No agent, CLI or account is needed, only curl. Each command prints
            a link that defaults to one view and 24 hours.
          </p>
          {(kind === "paste"
            ? [
                ["Create a paste", 'echo "Hello world" | curl -fsS --data-binary @- https://openduty.com/api/paste'],
                ["Share recent logs", "journalctl -n 100 | curl -fsS --data-binary @- https://openduty.com/api/paste"],
              ]
            : [
                ["Upload a downloadable file", "curl -fsS --data-binary @app.log 'https://openduty.com/api/upload?name=app.log'"],
              ]
          ).map(([name, command]) => (
            <div key={name} className="mt-4">
              <h3 className="font-medium">{name}</h3>
              <pre className="mt-2 overflow-x-auto rounded-lg border border-line bg-sand p-3">
                <code>{command}</code>
              </pre>
            </div>
          ))}
          <p className="mt-4 text-muted">
            Add <code>?ttl=900&amp;views=2</code> to set the expiry in seconds
            and the number of views. curl uploads use HTTPS and are encrypted on
            our server before storage, so the Worker sees the content while it
            handles the request. Redact sensitive logs first. Browser uploads on
            this page are encrypted locally and we never see the key.
          </p>
        </section>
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
