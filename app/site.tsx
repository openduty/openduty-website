import Link from "next/link";
import { ArrowRight, ArrowUpRight, Github } from "lucide-react";

export const APP = "https://app.openduty.com";
export const GITHUB = "https://github.com/openduty/openduty";
export const DOCS = `${GITHUB}/wiki`;

function Logo() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2 text-[23px] text-ink font-bold tracking-[-.05em]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo.svg" alt="" className="h-9 w-9" />
      OpenDuty
    </Link>
  );
}

export function Button({
  href,
  children,
  primary,
}: {
  href: string;
  children: React.ReactNode;
  primary?: boolean;
}) {
  return (
    <a
      href={href}
      className={`inline-flex gap-2 items-center justify-center rounded-lg px-5 py-3 text-sm font-medium transition-colors ${
        primary
          ? "bg-accent text-paper hover:bg-accent-dark"
          : "border border-line bg-paper text-ink hover:bg-sand"
      }`}
    >
      {children}
    </a>
  );
}

export function Header() {
  return (
    <header className="border-b border-line bg-white">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Logo />
        <div className="links flex flex-wrap items-center gap-8 text-sm font-medium">
          <Link href="/features">Features</Link>
          <Link href="/tools">Free tools</Link>
          <a href="/status">Status</a>
          <Link href="/#self-host">Self-host</Link>
          <Link href="/#pricing">Pricing</Link>
          <a href={DOCS} className="flex items-center gap-1">
            Docs <ArrowUpRight size={14} />
          </a>
        </div>
        <div className="flex items-center gap-6">
          <a
            href={GITHUB}
            className="hidden items-center gap-2 text-sm font-medium sm:flex"
          >
            <Github size={18} /> GitHub
          </a>
          <Button href={APP} primary>
            Get started <ArrowRight size={16} />
          </Button>
        </div>
      </nav>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-sm text-muted sm:flex-row">
        <Logo />
        <span className="flex flex-wrap justify-center gap-4">
          <Link href="/compare">Compare</Link>
          <Link href="/guides">Guides</Link>
          <Link href="/features">Features</Link>
          <Link href="/tools">Free tools</Link>
          <a href={DOCS} className="hover:text-ink">
            Docs
          </a>
          <a href={GITHUB} className="hover:text-ink">
            GitHub
          </a>
        </span>
        <span>© OpenDuty. Released under the MIT license.</span>
      </div>
    </footer>
  );
}
