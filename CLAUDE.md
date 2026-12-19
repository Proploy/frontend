# CLAUDE.md

Authoritative description of `frontend/`. Skills point here rather than restating these facts. When something here conflicts with a skill, this file wins, and the skill is the thing to fix.

## Setup
Copy `env.example` to `.env` before the first run. The file is `env.example`, with no leading dot. Do not set `DATABASE_URL` to run the app: Prisma is a command-line leftover and nothing at runtime imports it.

## Type checks
`npm run build` does not check types: `next.config.ts` sets `typescript.ignoreBuildErrors: true`, so a type error builds clean and ships. `npm run typecheck` is the only gate, and nothing in CI or Cloud Build runs it. Run it before you claim a change is done.

## Reaching the backend
The browser never calls `service-apis` directly and never holds a token for it. `ServiceApisBrowserClient` rewrites every request to `/api/proxy/<path>`, which attaches the token server-side.

When you add an authenticated backend route, add its prefix to `AUTH_REQUIRED_PREFIXES` in `app/api/proxy/[...path]/route.ts` in the same change. Without it the proxy forwards with no token and you get a 401 with no obvious cause. Nothing keeps this list in step with `service-apis`.

`lib/service-apis/client.ts` forwards only a fixed list of headers upstream. A header added anywhere else does not reach the backend unless you add it there too.

With no backend origin configured, `serviceApisFetch` returns an empty stub instead of failing. A page that renders with no data usually means `NEXT_PUBLIC_SERVICE_APIS_URL` is unset.

The contact form is the one deliberate exception: `ContactForm.tsx` and `ClosingCTA.tsx` post straight to `${NEXT_PUBLIC_SERVICE_APIS_URL}/api/v1/contact`, a public endpoint. A new authenticated call written that way has no token and fails.

## Silent failures
- A browser call to an origin missing from `connect-src` in `proxy.ts` is blocked by the CSP with no server-side trace.
- The proxy route logs nothing, so a backend 500 reaches the browser with no record here. Read the `service-apis` logs.

## Figma imports
Figma MCP exports use slash-separated CSS variables that do not exist here. They fall back silently to wrong fonts and weights, so fix them on every import:
- Font family: replace `font-[family-name:var(--font-family\/...)]` and `font-['DM_Sans:...',sans-serif]` with `font-[family-name:var(--font-dm-sans)]`.
- Font weight: replace `font-[var(--font-weight\/semibold,normal)]` (and `medium`, `bold`) with `font-semibold`, `font-medium`, `font-bold`.
- DM Sans is loaded with weights 400 to 700 only. Do not use `font-black`.
- After any import, this should find nothing:

```bash
grep -rEn "font-family\\\\/|font-weight\\\\/|'DM_Sans:|'Inter:" app components features lib
```

Figma assets go in `/public/figma-assets/`.

## Deployment
Cloud Run service `proploy-frontend` in `australia-southeast1`, built by `cloudbuild.yaml` on every push to `master`. No test runs between push and deploy, and every deploy takes 100% of traffic at once. Images tag `:latest`, not the commit SHA, so a revision does not record which commit it holds. There is no health route, which is why the service has no startup probe.
