import {
  ArrowRight,
  ArrowUpRight,
  GraduationCap,
  TrainFront,
  Hospital,
  Landmark,
  HeartHandshake,
} from "lucide-react";
import { APP, Button, DOCS, GITHUB } from "../site";
import Link from "next/link";
import { workflows } from "../tools/related";
import tools from "../tools/catalog.json";
import { catalog } from "./catalog";

import { canonical } from "../seo";
export const metadata = {
  ...canonical("/features"),
  title: "OpenDuty features — Monitoring, on-call and incident response",
  description:
    "Explore distributed checks, on-call schedules, incident response, status pages and self-hosting for the services people rely on.",
};

function Network() {
  return (
    <svg
      viewBox="0 0 480 320"
      className="mx-auto w-full max-w-[500px]"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <pattern id="grid" width="13" height="13" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1" fill="#cad6e5" />
        </pattern>
        <linearGradient id="ocean" x2="0.7" y2="1">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#cbdcf5" />
        </linearGradient>
      </defs>
      <ellipse cx="240" cy="160" rx="228" ry="153" fill="url(#grid)" />
      <g stroke="#090b10" strokeWidth="2">
        <path d="M92 79L388 241M92 241L388 79" strokeDasharray="5 6" />
        <circle cx="240" cy="160" r="111" fill="url(#ocean)" />
        <g transform="rotate(-16 240 160)" stroke="#6482aa" strokeWidth="1.5">
          <ellipse cx="240" cy="160" rx="56" ry="111" />
          <ellipse cx="240" cy="160" rx="111" ry="43" />
          <path d="M240 49v222M129 160h222M155 89q85 44 170 0M155 231q85-44 170 0" />
        </g>
        <path
          d="M129 164C20 267 249 182 359 112Q433 61 345 86"
          stroke="#1555ed"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <circle cx="240" cy="160" r="42" fill="#fff" />
        <HeartHandshake
          x="214"
          y="134"
          width="52"
          height="52"
          color="#1555ed"
        />
        {(
          [
            [92, 79, GraduationCap],
            [388, 79, Hospital],
            [92, 241, TrainFront],
            [388, 241, Landmark],
          ] as const
        ).map(([x, y, Icon]) => (
          <g key={x + y} transform={`translate(${x} ${y})`}>
            <circle r="30" cy="4" fill="#bacce5" />
            <circle r="30" fill="white" />
            <Icon x="-15" y="-15" width="30" height="30" strokeWidth={1.7} />
            <circle cx="22" cy="-20" r="6" fill="#1555ed" stroke="white" />
          </g>
        ))}
      </g>
    </svg>
  );
}

export default function Features() {
  return (
    <main className="mx-auto w-full max-w-6xl px-6 pb-20">
      <section className="grid items-center gap-8 py-12 md:grid-cols-[1.2fr_1fr] md:py-20">
        <div>
          <p className="font-mono text-xs font-medium tracking-widest uppercase text-muted">
            <span className="text-accent">●</span> OpenDuty features
          </p>
          <h1 className="feature-title">
            Monitoring and
            <br />
            <em>on-call.</em>
          </h1>
          <p className="max-w-lg text-lg leading-relaxed text-muted">
            Follow a failed checkout from the first browser check through
            escalation, investigation, customer updates and review.
          </p>
        </div>
        <Network />
      </section>
      <div className="grid items-start gap-8 border-t border-line pt-10 lg:grid-cols-[230px_1fr] lg:gap-16">
        <nav
          aria-label="Feature categories"
          className="flex flex-wrap gap-2 lg:sticky lg:top-8 lg:flex-col"
        >
          {catalog.map(({ icon: Icon, label, id }) => (
            <a
              key={id}
              href={`#${id}`}
              className="flex items-center gap-2 rounded-lg bg-sand px-3 py-2 text-sm font-medium lg:bg-white lg:py-3 lg:hover:bg-sand"
            >
              <Icon size={17} className="text-accent" />
              {label}
            </a>
          ))}
        </nav>
        <div>
          {catalog.map(
            ({ id, icon: Icon, label, title, features, example }) => (
              <section
                key={id}
                id={id}
                className="scroll-mt-8 border-b border-line pb-14 mb-14 last:border-0 last:mb-0"
              >
                <div className="flex items-center gap-2 text-sm font-medium text-muted">
                  <Icon size={19} className="text-accent" />
                  {label}
                </div>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
                  {title}
                </h2>
                <p className="mt-5 border-l-2 border-accent pl-5 text-base leading-relaxed text-muted">
                  {example}
                </p>
                <div className="mt-9 grid gap-x-10 gap-y-8 sm:grid-cols-2">
                  {features.map(([name, description, guide]) => (
                    <article key={name}>
                      <h3 className="font-semibold">
                        <a
                          className="hover:underline"
                          href={
                            guide
                              ? `${GITHUB}/blob/main/guides/${guide}.md`
                              : DOCS + "/Deployment"
                          }
                        >
                          {name}{" "}
                          <ArrowUpRight
                            className="inline text-muted"
                            size={15}
                          />
                        </a>
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-muted">
                        {description}
                      </p>
                    </article>
                  ))}
                </div>
                {workflows
                  .filter((w) => w.feature === id)
                  .map((w) => (
                    <nav
                      key={id}
                      aria-label={label + " tools"}
                      className="mt-7 flex flex-wrap gap-x-5 gap-y-3 text-sm font-medium text-accent"
                    >
                      {tools
                        .filter((t) => w.tools.includes(t.id))
                        .map((t) => (
                          <Link
                            className="hover:underline"
                            key={t.id}
                            href={"/tools/" + t.slug}
                          >
                            {t.title} →
                          </Link>
                        ))}
                    </nav>
                  ))}
              </section>
            ),
          )}
        </div>
      </div>
      <section className="rounded-2xl bg-ink px-6 py-14 text-center text-white">
        <h2 className="mb-6 text-3xl font-semibold tracking-tight">
          Start with the service your customers rely on
        </h2>
        <Button href={APP}>
          Get started <ArrowRight size={16} />
        </Button>
      </section>
    </main>
  );
}
