<p align="center">
  <a href="https://openduty.com"><img src="public/logo.svg" width="76" height="76" alt="OpenDuty"></a>
</p>

<h1 align="center">OpenDuty Website</h1>

<p align="center">
  Check a website, troubleshoot an outage, or draft an incident update.<br>
  <strong>21 free tools</strong> for browsers, scripts, and AI agents. No account required.
</p>

<p align="center">
  <a href="https://openduty.com"><strong>Website</strong></a> &nbsp;·&nbsp;
  <a href="https://openduty.com/tools"><strong>Free tools</strong></a> &nbsp;·&nbsp;
  <a href="https://openduty.com/tools/agents"><strong>API &amp; MCP</strong></a> &nbsp;·&nbsp;
  <a href="https://openduty.com/guides"><strong>Guides</strong></a> &nbsp;·&nbsp;
  <a href="https://app.openduty.com"><strong>Open the app ↗</strong></a>
</p>

---

This repository powers [openduty.com](https://openduty.com). Next.js and Tailwind CSS render the site. A Cloudflare Worker runs one-off diagnostics and serves the same tools over HTTP and MCP.

For continuous monitoring, on-call schedules, incident management, and the regional probe software, see [OpenDuty core](https://github.com/openduty/openduty).

## Find the right tool

| What are you investigating? | Try these tools |
| --- | --- |
| Is the site down? | [Website health](https://openduty.com/tools/website-health) · [Uptime](https://openduty.com/tools/is-it-down) · [HTTP status](https://openduty.com/tools/http-status) · [Redirects](https://openduty.com/tools/redirect-checker) |
| What’s slowing it down? | [Request waterfall](https://openduty.com/tools/website-speed-test) · [Web Vitals](https://openduty.com/tools/web-vitals) · [Screenshot](https://openduty.com/tools/website-screenshot) |
| Did the domain move work? | [SSL certificate](https://openduty.com/tools/ssl-checker) · [DNS lookup](https://openduty.com/tools/dns-lookup) · [Propagation](https://openduty.com/tools/dns-propagation) · [DNS records](https://openduty.com/tools/dns-records) · [Domain expiry](https://openduty.com/tools/domain-expiry) |
| Can mail servers and crawlers find it? | [Email DNS](https://openduty.com/tools/email-dns) · [robots.txt](https://openduty.com/tools/robots-txt) · [Sitemap validator](https://openduty.com/tools/sitemap-validator) |
| When should a job alert? | [Cron & heartbeat tester](https://openduty.com/tools/cron-tester) · [Uptime calculator](https://openduty.com/tools/uptime-calculator) |
| How do we communicate an outage? | [Status page](https://openduty.com/tools/status-page-generator) · [Postmortem](https://openduty.com/tools/incident-postmortem-generator) · [Incident cost](https://openduty.com/tools/incident-cost) · [Uptime badge](https://openduty.com/tools/uptime-badge) |

**Working through a site move?** Follow the [DNS and TLS walkthrough](https://openduty.com/guides/verify-dns-and-tls). During an outage, start with the [incident update](public/templates/incident-update.md) and [resolution](public/templates/incident-resolution.md) templates.

## Run a check from your terminal

Read the first HTTPS response from a public domain. The HTTP tool stops before following redirects.

```sh
curl -fsS https://openduty.com/api/tools/http \
  -H 'Content-Type: application/json' \
  -d '{"site":"example.com"}'
```

The response includes the host, HTTP status, time to receive headers in milliseconds, and selected response headers.

| Interface | Endpoint |
| --- | --- |
| Tool IDs and input schemas | [GET /api/tools](https://openduty.com/api/tools) |
| Run a tool | `POST https://openduty.com/api/tools/{id}` |
| OpenAPI | [Download the specification](https://openduty.com/tools/openapi.json) |
| MCP · Streamable HTTP | `https://openduty.com/mcp` |

MCP clients can discover tools with `tools/list` and run them with `tools/call`. See the [agent guide](https://openduty.com/tools/agents) for examples. Treat results from external sites and DNS as untrusted input.

## Run locally

Use **Node.js 24** and npm. From the repository root, install the locked dependencies and start the full site.

```sh
npm ci
npm run preview
```

Open [localhost:8787/tools](http://localhost:8787/tools). Wrangler builds the static site and runs the Worker locally. The first browser-based check may download Chromium. Retry the check once the download finishes.

> [!TIP]
> For page and styling changes, run `npm run dev` and open [localhost:3000](http://localhost:3000). Use `npm run preview` to test network checks, the API, or MCP. Keep local previews on loopback.

### Where to make changes

| Working on | Start here |
| --- | --- |
| Homepage and feature descriptions | [Homepage](app/page.tsx) · [Feature catalog](app/features/catalog.ts) |
| Tool directory, forms, and results | [Tool catalog](app/tools/catalog.json) · [Input options](app/tools/options.json) · [Checker](app/tools/checker.tsx) |
| HTTP routing and diagnostics | [Worker entry point](worker/index.mjs) · [Diagnostics](worker/diagnostics.mjs) · [Browser timings](worker/speed.mjs) |
| OpenAPI and MCP | [Agent interfaces](worker/agents.mjs) |
| Guides and comparisons | [Guides](app/guides) · [Comparisons](app/compare) |
| Search and discovery | [Sitemap](scripts/sitemap.mjs) · [Markdown](scripts/markdown.mjs) · [Search index](scripts/search-index.mjs) |

### Check your changes

```sh
npm run lint
npm test
npm run build:workers
```

The Worker tests run offline. The production build exports the site to `out/`, validates canonical URLs, structured data and internal links, then generates Markdown and the search index. Run `node scripts/check-pages.mjs` to repeat the page checks against an existing export.

## Deployment and operations

<details>
<summary><strong>Deploy to Cloudflare Workers</strong></summary>

Wrangler runs the build automatically using [wrangler.jsonc](wrangler.jsonc). For Cloudflare Workers Builds, use the repository root, leave the build command blank, and set the deploy command to `npx wrangler deploy`. The Worker name is `openduty-website`.

Preview the deployment bundle without publishing it.

```sh
npm run deploy -- --dry-run
```

To publish from an authenticated workstation, run `npx wrangler login` followed by `npm run deploy`.

Verify the [tool catalog](https://openduty.com/api/tools), [sitemap](https://openduty.com/sitemap.xml), and [browser tools](https://openduty.com/tools) after deployment.

</details>

<details>
<summary><strong>Run the standalone frontend in Docker</strong></summary>

`npm run build` produces the standalone Next.js server used by the [Dockerfile](Dockerfile). The container serves the frontend. The diagnostic API and MCP require the Worker.

```sh
docker build -t openduty-website .
docker run --rm -p 127.0.0.1:3000:3000 openduty-website
```

</details>

<details>
<summary><strong>Check limits and network safeguards</strong></summary>

> [!IMPORTANT]
> Deploy with public-only outbound access and no private network bindings. DNS screening and the outbound fetch resolve separately.

| Scope | Limit or behavior |
| --- | --- |
| Requests | One public domain per check. Browser requests must be same-origin. |
| Quotas | API and MCP share 30 calls per client and 30 per target domain per minute at each Cloudflare location. Each selected region counts separately. |
| Time | One 10-second Worker budget per check. |
| Page speed | Fresh Chromium session, up to 80 requests and 12 hosts. Navigation stops after 8 seconds or 10 MiB of transfer. |
| Redirects and files | Up to five public HTTPS redirects. File reads are capped at 512 KiB. Uptime and HTTP checks stop at the first response. |

Speed, Web Vitals, screenshot, health and standard SSL checks use Cloudflare Browser Run. The speed test permits public HTTPS GET requests and measures through the page load event. Timings include request interception and DNS screening. Reported paths omit query strings.

The standard SSL check disables JavaScript and blocks further requests after the first response. If Chromium rejects the certificate, the check reports an error without certificate dates.

DNS lookup supports Cloudflare, Google and custom public nameservers. A custom hostname is resolved through Cloudflare, then queried at its first public address over TCP port 53. The 1.1.1.1 preset uses DNS over HTTPS.

</details>

<details>
<summary><strong>Enable regional TLS and DNS checks</strong></summary>

Standard checks work without regional infrastructure. To add a location, install [openduty-probe](https://github.com/openduty/openduty/blob/main/guides/probe.md) and verify its authenticated health endpoint, location ID and outbound network.

Store the configuration as a Worker secret. Keep tokens out of Git and browser code.

```sh
npx wrangler secret put REGIONAL_PROBES
```

Supply a JSON array with up to three entries. Replace each example value before use.

```json
[
  {
    "id": "frankfurt",
    "origin": "https://fra-probe.example.com",
    "token": "<unique random token of at least 32 characters>"
  }
]
```

Use a unique ID and token for each probe. The HTTPS origin must have no path or trailing slash. Remove an entry to disable a location or set the array to `[]` to disable regional checks.

[GET /api/tools/locations](https://openduty.com/api/tools/locations) lists configured IDs and capabilities. Check probe health separately. Send `{"site":"example.com","regions":["frankfurt"]}` to `/api/tools/tls` or `/api/tools/propagation` using an available ID. The Worker calls the probes concurrently within one shared deadline.

DNS defaults to the probe’s system A and AAAA lookup. Leave `typedDNS` unset until the probe supports the [extended contract](https://github.com/openduty/openduty/issues/134). Typed responses must echo `record` and `resolver` in `details` and include `rcode`, an `answers` string array and numeric `ttl` in seconds. Regional TLS can also display `ip`, `handshake_ms` and `sha256` when supplied.

</details>

<details>
<summary><strong>Search verification and sitemaps</strong></summary>

The sitemap is generated before development and production builds. Edit [the generator](scripts/sitemap.mjs) when adding a new dynamic route family.

Keep the existing Google DNS verification record and the homepage’s public Bing verification tag. For HTML verification, set `GOOGLE_SITE_VERIFICATION` or `BING_SITE_VERIFICATION` in the build environment using only the public tag content. Rebuild and confirm the homepage tags.

Check ownership and submission status in [Google Search Console](https://search.google.com/search-console) and [Bing Webmaster Tools](https://www.bing.com/webmasters/). Submit [sitemap.xml](https://openduty.com/sitemap.xml) there when needed.

</details>

<details>
<summary><strong>Measure aggregate usage</strong></summary>

The `TOOL_USAGE` binding writes to [Workers Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/get-started/). Confirm the dataset is available on the target account. Each event records the channel, tool ID (or `site` for general app clicks), event name and a count. Targets, raw URLs, headers, drafts, cookies and visitor IDs are excluded. Rate limiters use IPs separately. Browser analytics respect Global Privacy Control and Do Not Track.

Use the Analytics Engine SQL API to compare starts and successes by channel. For local generators, a start means the first interaction and success means a valid preview. Exports and app clicks measure actions. They cannot establish unique visitors or signups. Browser events can be blocked or spoofed.

```sql
SELECT toDate(timestamp) AS day, blob1 AS channel, blob2 AS tool,
       blob3 AS event, SUM(_sample_interval * double1) AS events
FROM openduty_website_tools
WHERE timestamp > NOW() - INTERVAL '28' DAY
GROUP BY day, channel, tool, event
ORDER BY day DESC
```

</details>

---

[Report a website issue](https://github.com/openduty/openduty-website/issues/new) · [Website roadmap](https://github.com/openduty/openduty-website/issues/10) · [OpenDuty core](https://github.com/openduty/openduty)

### Encrypted sharing tools

`/tools/secret-share`, `/tools/pastebin` and `/tools/send-file` encrypt in the browser with AES-256-GCM. The key stays in the URL fragment, so the Worker stores only ciphertext. They are intentionally not part of the tools API or MCP catalog, because an agent would need the key.

`POST /api/share?kind=secret|paste|file&ttl=<seconds>&views=<n>` stores an item in a `Share` Durable Object with SQLite storage, which gives atomic one-time reads. `POST /api/share/<id>/open` consumes a view and `GET /api/share/<id>/meta` reads without consuming. Limits are 64 KB for secrets, 512 KB for pastes and 10 MB for files. Expiry is up to 7 days (30 for pastes) and expired items are deleted by an alarm. The `SHARE_LIMIT` binding allows 60 requests per minute per client. Nothing about contents goes to analytics or logs.

### Upload with curl

These endpoints receive plaintext over HTTPS and encrypt it in the Worker before storage. The Worker sees the content and generates the key. Redact logs first. Use the browser form for client-side encryption. Keep the printed link private.

```sh
tail -n 100 app.log | curl -fsS --data-binary @- https://openduty.com/api/paste
curl -fsS --data-binary @app.log 'https://openduty.com/api/paste?ttl=900&views=2'
curl -fsS --data-binary @app.log.gz 'https://openduty.com/api/upload?name=app.log.gz'
```

POST a raw body with Content-Length. Use `/api/paste` for UTF-8 text up to 512 KiB and `/api/upload` for downloads up to 10 MiB. The optional download name appears in the request URL. Both return a plain-text link valid for one view or 24 hours by default. Set `ttl` in seconds and `views` within the limits above.

### Cloud activity

`GET /api/activity` provides the homepage with the number of check results recorded in the last 24 hours, the current number of enabled monitors and a UTC measurement timestamp. Each reporting agent contributes its own results. The website Worker needs the encrypted `ACTIVITY_TOKEN` secret. The upstream service caches counts for a minute and the edge caches public responses for 15 seconds. The homepage refreshes once per minute while visible and hides the panel if the service is unavailable.

`GET /api/status` measures openduty.com from each configured regional probe for the homepage: HTTP status, time to first byte and certificate days remaining. It needs `REGIONAL_PROBES`, caches for 60 seconds at the edge so visitors never trigger probe calls, and the homepage hides the panel if no probe responds.

### Public outage reporter

The Worker serves HTML at [Service status](https://openduty.com/status), `/status/{slug}` and `/status/methodology`. The homepage embeds the first four services, prioritizing disruptions. No JavaScript or visitor-triggered checks are needed.

The Worker reads only the public core endpoints on app.openduty.com and caches successful JSON for 60 seconds. Check `/api/public/reporter.json` and `/api/public/reporter/google.json` on core before rolling out the same paths on the apex. Configure the dedicated reporter organization and provision approved endpoints in core first. Missing upstream data produces an unavailable report. The website's free-tool probes and their credentials are separate.
