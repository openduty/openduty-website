# OpenDuty website

Marketing site for OpenDuty, built with Next.js and Tailwind CSS.

## Development

```sh
npm install
npm run dev
```

Open http://localhost:3000.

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

Pushes to `main` build and publish the image to Harbor and GHCR via `.github/workflows/docker.yml`
(uses the org secrets `HARBOR_REGISTRY`, `HARBOR_USERNAME`, `HARBOR_PASSWORD`, `HARBOR_PROJECT`).
