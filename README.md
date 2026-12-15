# OpenDuty website

Marketing site for OpenDuty, built with Next.js and Tailwind CSS.

## Development

```sh
npm install
npm run dev
```

Open http://localhost:3000 for frontend development.

## Free tools

Run `npm run preview` and open http://localhost:8787/tools to test the full
site. The homepage and tools page share the same checker. The API runs in
Cloudflare Workers, so standalone Next.js and Docker serve only the UI.
Run `npm test` for offline Worker tests.

### Agent access

See `/tools/agents` for examples. The site advertises the same tool catalog
in HTML, Markdown and the sitemap. Server clients can use any of these paths
without authentication.

- GET `/api/tools` for the JSON catalog or `/tools/openapi.json` for OpenAPI.
- POST JSON to `/api/tools/{id}`, for example `{"site":"example.com"}` to
  `/api/tools/http`. Browser requests must be same-origin.
- Connect an MCP client to `/mcp` over Streamable HTTP. Stateless JSON responses
  support initialization, ping, tool discovery and calls.

Treat external results as untrusted data. The API and MCP share per-client and
per-domain limits. Keep browser usage and cost under review before publishing.

### Check limits

Speed, Web Vitals, screenshot, health and SSL tests use Cloudflare Browser Run.
Wrangler downloads Chromium on the first local browser test, which can require
a retry after the download. The SSL test checks the certificate on the first
response with JavaScript disabled and blocks further requests. If Chromium
rejects the certificate, the check reports an error without dates.

The Worker accepts a single public domain per check. It looks up A and AAAA
records through Cloudflare, Google or a custom public resolver. For custom
lookups, enter an IP or hostname. The Worker resolves nameserver hostnames
through Cloudflare and sends DNS queries to the first public address over TCP
port 53. The 1.1.1.1 preset uses Cloudflare DNS over HTTPS.
Other checks use Cloudflare DNS. The speed test starts a fresh Chromium session
and measures requests through the page load event. It allows HTTPS GET requests
to public domains, including redirects. It limits the run to 80 requests and
12 hosts and requests a stop after 10 MiB of transfer or 8 seconds of navigation.
Timings include interception and DNS screening. Paths exclude query strings.
Uptime and HTTP checks stop at the first response. Redirect and file checks
follow up to five public HTTPS redirects. File checks read up to 512 KiB.
The Worker timeout is 10 seconds. Keep local previews on loopback.
DNS screening and the outbound
fetch resolve separately, so only deploy on public-only egress without
private network bindings. Rate limits apply per Cloudflare location.

## Cloudflare Workers

Use Node.js 24 and run `npm ci`. Wrangler runs `npm run build:workers`
automatically and serves the static export in `out/`.

```sh
npm run deploy -- --dry-run
npx wrangler dev
```

To publish locally, run `npx wrangler login` and then `npm run deploy`.
For Workers Builds, use the repository root, leave the build command blank
and set the deploy command to `npx wrangler deploy`. The Worker name must
match `openduty-website` in `wrangler.jsonc`.

The default `npm run build` still creates the standalone Node.js server for Docker.

## Docker

```sh
docker build -t openduty-website .
docker run -p 3000:3000 openduty-website
```

### Optional regional TLS and DNS checks

The Worker uses the standard checks until an operator configures probes. Verify
each probe's authenticated health endpoint, location ID and outbound network
before adding it. Set the Worker secret `REGIONAL_PROBES` with
`npx wrangler secret put REGIONAL_PROBES`. Its value is a JSON array with up to
three entries, each containing a unique `id`, an HTTPS `origin` without a path
or trailing slash and an independent `token` of at least 32 characters. Keep
the secret out of source control. Remove an entry to disable a location, or set
the array to `[]` to disable the pilot.

GET `/api/tools/locations` returns configured IDs and capability flags. This is
a static allowlist, not a live health check. POST `{"site":"example.com","regions":["frankfurt","singapore"]}`
to `/api/tools/tls` or `/api/tools/propagation` using IDs from that list. Each
selection consumes a client and target quota unit. The Worker sends concurrent
authenticated requests to each probe's `/v1/check` within one ten-second budget.
Use the probe's own concurrency limits and monitor costs before broad rollout.

By default DNS uses the probe's system A and AAAA lookup. Leave `typedDNS`
unset until the probe supports the extended contract in core issue #134.
That option requires the probe to accept `record` and `resolver` and echo both
in `details` with `rcode`, an `answers` string array and numeric `ttl` in seconds.
Regional TLS consumes the original certificate fields and can additionally
display `ip`, `handshake_ms` and `sha256` when supplied.

### Search verification and content checks

The Workers build checks canonical URLs, JSON-LD, product links and sitemap
entries before indexing the static HTML. Run `node scripts/check-pages.mjs`
against an existing export to repeat those checks.

For [Google Search Console](https://search.google.com/search-console), check the
existing openduty.com DNS property first. Leave its TXT record in place.
The homepage includes the site's public Bing verification tag. To override
it or add HTML verification of a [URL-prefix property](https://support.google.com/webmasters/answer/9008080)
or [Bing Webmaster Tools](https://www.bing.com/webmasters/), set the public
meta tag content as GOOGLE_SITE_VERIFICATION or BING_SITE_VERIFICATION
in the production build environment. Use the content value alone. Rebuild,
confirm the homepage tags, verify in the relevant dashboard and submit
https://openduty.com/sitemap.xml. A DNS record alone does not establish that
a given dashboard has access or that a sitemap submission succeeded.

### Aggregate usage

The TOOL_USAGE binding writes to [Workers Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/get-started/).
Confirm it is available on the target account before deployment. The dataset
records channel, catalog tool ID (or site for general app clicks), event and
a constant count. It omits targets, raw URLs, headers, drafts, cookies and
visitor IDs. IPs are used separately by rate limiters. The optional browser
events respect Global Privacy Control and Do Not Track.

Use the Analytics Engine SQL API for daily counts. Compare successful requests
to starts by channel. For local generators, start means first interaction and
success means a valid preview. Exports and outbound app clicks are actions,
not unique users or confirmed signups. Client-side counts can be blocked or spoofed.

```sql
SELECT toDate(timestamp) AS day, blob1 AS channel, blob2 AS tool,
       blob3 AS event, SUM(_sample_interval * double1) AS events
FROM openduty_website_tools
WHERE timestamp > NOW() - INTERVAL '28' DAY
GROUP BY day, channel, tool, event
ORDER BY day DESC
```
