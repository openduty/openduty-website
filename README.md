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
