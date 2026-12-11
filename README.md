# Schema Intelligence – Pharma GEO agent (prototype)

A static, clickable prototype of a pharma structured-data agent: run site audits, score schema
health, generate evidence-backed JSON-LD, validate it, route findings to MLR review and
benchmark competitors.

> **Simulated data only.** Every page, schema, score and competitor in this prototype is
> synthetic. No live website, crawler or AI API is contacted.

A single self-contained HTML file with hash-based routing: CSS and the seven script modules
(catalog, data, core, views, projects, gen, repository) are inline. No framework, no bundler,
no build step.

| File | Purpose |
| --- | --- |
| `index.html` | The whole app |
| `vercel.json` | Clean URLs, cache and security headers |
| `scripts/check-routes.cjs` | Opens every route and reports console or network errors |
| `docs/schema-intelligence-logic.html` | Logic reference: scoring, generator, validator, audit workflow |
| `docs/deployment-blueprint.html` | Deployment and release blueprint |
| `.claude/skills/` | Agent skills that apply the same rules as the app |

Routes: `#dashboard`, `#new-audit`, `#projects`, `#projects/<id>`, `#generator`, `#validator`,
`#pharma-repository`, `#competitors`.

Audits and saved schema versions are stored in the browser's `localStorage`
(`si-audits-v4`, `si-schemas-v1`). Clear them to reset the sample workspace.

## Agent skills

| Skill | Purpose |
| --- | --- |
| `pharma-schema-repository` | Single rule source: in-scope types, required and gated properties, enumerations, claim screening, Google eligibility |
| `pharma-schema-generator` | Evidence-backed JSON-LD for one page |
| `pharma-schema-validator` | Layered validation, safe fixes, diagnostic score, blocking |
| `pharma-schema-audit` | Audit workflow, schema health score, page status, GEO checks, MLR review |

Change rules in `pharma-schema-repository` first, and keep them in step with `index.html`.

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
