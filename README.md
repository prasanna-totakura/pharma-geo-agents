# Schema Intelligence – Pharma GEO agent (prototype)

A static, clickable prototype of a pharma structured-data agent: analyse a page, generate
JSON-LD, validate it, review evidence, compare competitors, check GEO readiness and export
reports.

> **Simulated data only.** Every page, schema, score and competitor in this prototype is
> synthetic. No live website, crawler or AI API is contacted.

Plain HTML, CSS and JavaScript with hash-based routing. No framework, no bundler, no build step.

| File | Purpose |
| --- | --- |
| `index.html` | App shell and entry point |
| `app.css` | Styles |
| `catalog.js` | Schema.org type catalogue |
| `data.js` | Synthetic fixtures |
| `core.js` | State, routing and helpers |
| `views.js` | Route views |
| `vercel.json` | Clean URLs, cache and security headers |
| `scripts/check-routes.cjs` | Opens every route and reports console or network errors |
| `docs/deployment-blueprint.html` | Deployment and release blueprint |

Routes: `#overview`, `#analyze`, `#intelligence`, `#generator`, `#validator`, `#competitors`,
`#geo`, `#review`, `#reports`, `#guide`.

## Run locally

```bash
npx serve .
```

Then open http://localhost:3000. Any static file server works (`python3 -m http.server 3000`).

To check every route for console errors and broken paths (needs Playwright once:
`npm i -D playwright && npx playwright install chromium`):

```bash
node scripts/check-routes.cjs http://localhost:3000
```

## Deploy

The site is deployed on Vercel from the `main` branch of this GitHub repository.

- **Production:** every push to `main` deploys automatically.
- **Previews:** every pull request gets its own preview URL.
- **Settings:** Framework preset "Other", no build command, output directory = repository root
  (already set in `vercel.json`).

First-time setup:

```bash
npm i -g vercel
vercel login
vercel link
vercel git connect
vercel --prod
```

Shipping an update:

```bash
git add -A && git commit -m "Describe the change" && git push origin main
```

Then check the live site with `node scripts/check-routes.cjs https://<your-domain>`.

## Head tags

`index.html` should include, inside `<head>`:

```html
<meta name="description" content="Schema Intelligence – a prototype pharma GEO agent that generates, validates and evidences JSON-LD. Simulated data only.">
<meta property="og:title" content="Schema Intelligence – Pharma GEO agent">
<meta property="og:description" content="Prototype: generate, validate and evidence pharma structured data. Simulated data only.">
<meta property="og:type" content="website">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
```
