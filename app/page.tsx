import { CloudActivity } from "./activity";
import { LiveStatus } from "./live-status";
import Link from "next/link";
import { ArrowRight, Terminal } from "lucide-react";
import { catalog } from "./features/catalog";
import { APP, GITHUB, DOCS, Button } from "./site";
import { Checker } from "./tools/checker";
import { ServerArt } from "./server-art";
import { canonical } from "./seo";

export const metadata = {
  ...canonical("/"),
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    // Public verification value for the openduty.com Bing Webmaster property.
    other: {
      "msvalidate.01":
        process.env.BING_SITE_VERIFICATION || "6B5954C9E597484EECD811DD8B09A330",
    },
  },
};

const compare = [
  ["Hosted option", true, false, true],
  ["Self-hostable", true, true, false],
  ["Open source", true, true, false],
  ["Multi-region checks", true, false, true],
  ["Unlimited status pages", true, true, false],
];

const plans = [
  {
    name: "Self-hosted",
    price: "Free",
    note: "Forever, on your hardware",
    items: ["Unlimited monitors", "All integrations", "Community support"],
    cta: "View on GitHub",
    href: GITHUB,
  },
  {
    name: "Cloud (trial)",
    price: "Trial",
    note: "Pricing coming soon. No charge during the trial.",
    items: [
      "We host and maintain it",
      "Multi-region checks",
      "Custom-domain status pages",
      "Email support",
    ],
    cta: "Join the trial",
    href: APP,
    featured: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    note: "Dedicated instance, built for you",
    items: [
      "Private instance set up by us",
      "SSO & audit log",
      "SLA and priority support",
    ],
    cta: "Enterprise inquiries",
    href: GITHUB + "/issues",
  },
];

function Tick({ on }: { on: boolean }) {
  return on ? (
    <span className="text-ok">✓</span>
  ) : (
    <span className="text-line">—</span>
  );
}

export default function Home() {
  return (
    <>
      <main>
        <div className="mx-auto max-w-6xl px-6 pb-16">
          <section className="hero">
            <div>
              <a
                href={GITHUB}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 font-mono text-xs font-medium"
              >
                <span className="size-2 rounded-full bg-accent" /> Open source{" "}
                <span className="text-slate-400">/</span> MIT license
              </a>
              <h1>
                Stay ahead
                <br />
                of <em>downtime.</em>
              </h1>
              <p className="max-w-[460px] text-lg leading-relaxed text-muted">
                Test your API and checkout flow, page the on-call engineer, and
                keep customers informed on a status page. Self-host OpenDuty or
                try the Cloud trial.
              </p>
              <div className="mt-8 flex gap-3">
                <Button href={APP} primary>
                  Get started <ArrowRight size={18} />
                </Button>
                <Button href="#self-host">
                  <Terminal size={18} /> Self-host
                </Button>
              </div>
            </div>
            <ServerArt />
          </section>
          <iframe
            src="/status/embed"
            title="Public outage report"
            height="340"
            className="block w-full rounded-2xl border-0"
          />
          <a
            href="/status"
            className="mt-3 inline-flex items-center gap-2 font-medium text-accent hover:underline"
          >
            View full outage report <ArrowRight size={16} />
          </a>
          <CloudActivity />
          <LiveStatus />
          <section className="mt-16">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-3xl font-semibold tracking-tight">Check your website for free</h2>
              <Link href="/tools" className="inline-flex items-center gap-2 font-medium text-accent hover:underline">
                Browse all tools <ArrowRight size={16} />
              </Link>
            </div>
            <Checker />
          </section>
        </div>

        <section className="border-y border-line bg-sand">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <div className="flex flex-wrap items-center justify-between gap-5">
              <h2 className="text-3xl font-semibold tracking-tight">
                From the first failed check to the final update
              </h2>
              <Link
                className="inline-flex items-center gap-2 font-medium text-accent hover:underline"
                href="/features"
              >
                Explore all features <ArrowRight size={18} />
              </Link>
            </div>
            <div className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {catalog.map(({ id, icon: Icon, label, summary }) => (
                <Link
                  key={id}
                  href={`/features#${id}`}
                  className="group border-t border-line pt-5 hover:border-accent"
                >
                  <Icon className="text-accent" size={25} />
                  <h3 className="mt-4 flex items-center gap-2 font-semibold group-hover:text-accent">
                    {label}
                    <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted">{summary}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>
        <section
          id="self-host"
          className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-24 lg:grid-cols-2"
        >
          <div>
            <h2 className="text-3xl font-semibold tracking-tight">
              Your data, your servers
            </h2>
            <p className="mt-4 text-muted">
              Try OpenDuty locally with Docker Compose. The getting started guide
              walks you through creating an admin account, setting up on-call
              coverage and sending your first alert.
            </p>
            <div className="mt-8 flex gap-3">
              <Button href={`${DOCS}/Getting-Started`} primary>
                Read the docs
              </Button>
              <Button href={GITHUB}>Star on GitHub</Button>
            </div>
          </div>
          <pre className="min-w-0 overflow-x-auto rounded-2xl bg-ink p-6 font-mono text-sm leading-relaxed text-sand">
            {`$ git clone https://github.com/openduty/openduty
$ cd openduty
$ export OPENDUTY_ADMIN_EMAIL=you@example.com
$ export OPENDUTY_ADMIN_PASSWORD
# Enter your admin password when prompted
$ printf "Admin password: "; read -rs OPENDUTY_ADMIN_PASSWORD
$ docker compose up --build

# Open http://localhost:8080/`}
          </pre>
        </section>

        <section className="border-y border-line bg-sand py-24">
          <div className="mx-auto max-w-4xl px-6">
            <h2 className="text-center text-3xl font-semibold tracking-tight">
              The best of both worlds
            </h2>
            <table className="mt-10 w-full overflow-hidden rounded-2xl border border-line bg-paper text-sm">
              <thead>
                <tr className="border-b border-line text-left text-muted">
                  <th className="p-4 font-medium" />
                  <th className="p-4 font-semibold text-ink">OpenDuty</th>
                  <th className="p-4 font-medium">Uptime Kuma / Statping</th>
                  <th className="p-4 font-medium">Hosted-only tools</th>
                </tr>
              </thead>
              <tbody>
                {compare.map(([label, a, b, c]) => (
                  <tr
                    key={label as string}
                    className="border-b border-line last:border-0"
                  >
                    <td className="p-4">{label as string}</td>
                    <td className="p-4">
                      <Tick on={a as boolean} />
                    </td>
                    <td className="p-4">
                      <Tick on={b as boolean} />
                    </td>
                    <td className="p-4">
                      <Tick on={c as boolean} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-6xl px-6 py-24">
          <h2 className="text-center text-3xl font-semibold tracking-tight">
            Simple pricing
          </h2>
          <p className="mt-3 text-center text-muted">
            Run OpenDuty yourself for free or join the OpenDuty Cloud trial. Cloud pricing is not active yet.
          </p>
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {plans.map((p) => (
              <div
                key={p.name}
                className={`flex flex-col rounded-2xl border p-8 ${p.featured ? "border-accent bg-white shadow-sm" : "border-line bg-paper"}`}
              >
                <h3 className="font-semibold">{p.name}</h3>
                <p className="mt-4 text-4xl font-semibold tracking-tight">
                  {p.price}
                </p>
                <p className="mt-1 text-sm text-muted">{p.note}</p>
                <ul className="mt-6 flex-1 space-y-2 text-sm">
                  {p.items.map((i) => (
                    <li key={i}>
                      <span className="mr-2 text-ok">✓</span>
                      {i}
                    </li>
                  ))}
                </ul>
                <div className="mt-8">
                  <Button href={p.href} primary={p.featured}>
                    {p.cta}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 pb-24">
          <div className="rounded-2xl bg-ink px-8 py-16 text-center text-paper">
            <h2 className="text-3xl font-semibold tracking-tight">
              Monitor your first service
            </h2>
            <p className="mt-3 text-sand/70">
              Try the Cloud trial, or self-host for free.
            </p>
            <div className="mt-8 flex justify-center">
              <Button href={APP}>
                Get started <ArrowRight size={16} />
              </Button>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
