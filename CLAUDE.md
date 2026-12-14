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

### Never dark text on a solid blue fill

Any control with a solid cobalt or ink fill carries light text. Never black,
near-black, `var(--ink)`, or inherited body colour. This holds for every
component, including nested spans, icons and links inside the control.

**Use the design system's classes and this is handled for you:**

```jsx
<button className="pp-btn pp-btn--cobalt">Search</button>
```

`app/v2-pages.css` already guards `.pp-btn--cobalt`, `.pp-btn--primary` and
`.pp-btn--soft[aria-pressed="true"]` with a `color:#fff` rule, a `*` rule for
children, and `stroke:currentColor` for SVGs. Add sizing overrides in your own
class, never the fill or the text colour.

**Why a bespoke button silently breaks.** The element reset near the top of
`app/v2-pages.css`:

```css
.pp-scope button, .pp-scope input, .pp-scope textarea, .pp-scope select { color: inherit; }
```

is specificity (0,1,1). A one-class rule like `.my-button { background: var(--cobalt); color: #fff }`
is (0,1,0), so the reset wins and the button renders near-black text on blue.
Nothing errors and the background still applies, so it looks intentional. The
guarded `.pp-btn.pp-btn--cobalt` is (0,2,0), which clears the reset.

If you genuinely cannot use `.pp-btn`, the bespoke rule needs at least two
classes of specificity plus its own `*` and `svg` child rules. Verify with
`getComputedStyle(el).color` rather than by eye: on a mid-blue fill, near-black
text reads as "dark" in a screenshot and is easy to wave through.

## Deployment
Cloud Run service `proploy-frontend` in `australia-southeast1`, built by `cloudbuild.yaml` on every push to `master`. No test runs between push and deploy, and every deploy takes 100% of traffic at once. Images tag `:latest`, not the commit SHA, so a revision does not record which commit it holds. There is no health route, which is why the service has no startup probe.
