# Schema Intelligence: build plan (Step 1, for approval)

Status: **proposal, no code written yet.** Sources read: `index.html` (which contains the
prototype's `catalog.js`, `data.js`, `core.js`, `views.js`, `projects.js`, `gen.js` and the
repository module inline: there are no separate `core.js` / `projects.js` files in this repo),
`docs/schema-intelligence-logic.html`, and the four skills in `.claude/skills/`.

---

## 1. Screens and workflows in the prototype

| Route | Screen | What it does today | Becomes |
| --- | --- | --- | --- |
| `#dashboard` | Dashboard | KPIs from the latest completed audit (schema health, critical issues, key-type coverage, decisions pending incl. MLR), health trend, audits needing attention | `/dashboard`: same layout, reads `/api/audits` |
| `#new-audit` | New audit | Name, domains in scope, scope mode (single / selected URLs / sitemap), market, brand profile (brand, molecule, organisation) | `/audits/new`: adds page limit (default 25), audience hints, product page URL (for the shared Drug @id) |
| `#projects` | Projects | All audits: filter (open / review / draft / done), search, compare completed audits | `/audits` |
| `#projects/<id>` | Project workspace | 4-step stepper: **Setup → Page retrieval → Schema validation → Findings review**, with pause/resume, progress, page table, page drawer (Issues / Schema health / Markup / Evidence), findings with Confirm or Record MLR approval, Complete audit, report summary | `/audits/[id]`: steps driven by real batched runs |
| `#generator` | Schema Generator | Page + type picker (grouped by repository, tagged Missing / Present-valid / Needs correction / Not recommended), field editor with value states (Detected / Pre-filled / Edited / Approval required), live JSON-LD preview with diff vs live markup, Generate, Reset, Save version, Download, Validate → | `/generator` |
| `#validator` | Schema Validator | Paste JSON-LD (or receive from generator), findings by severity and layer, per-finding fix, Fix all, buckets + diagnostic score, Blocked flag, Google eligibility table, before/after diff | `/validator` (built first) |
| `#pharma-repository` | Repository | Reference of the 34 repository types in 8 groups with required / recommended / gated props and guidance | `/repository`: rendered from the single config |
| `#competitors` | Competitor Analysis (optional) | Fixed sample coverage matrix and gaps | `/competitors`: **decision needed** (see §8) |
| (in workspace) | Report | "Report summary" card, KPIs, per-page table; only JSON-LD download exists | `/audits/[id]/report` + exports JSON-LD, CSV, Excel |

Status lifecycles kept as in the prototype and skills: audit **Draft → In progress → Paused →
Review pending → Completed**; change requests **Detected → Drafted → Review → Approved →
Implemented → Verified/reopened**.

## 2. Where each prototype function lives and where it moves

All logic moves to `lib/schema/` (pure TypeScript, no DOM, no DB), imported by API routes.

| Prototype symbol | Prototype location | New module |
| --- | --- | --- |
| `REPO_GROUPS`, `REQ`, `REPO_APPROVAL`, `D.gated`, `D.enums`, `D.claimWords`, `D.google`, `D.typeInfo` (guidance), `DISEASE` regex, `FIELDS` (generator fields) | core.js / data.js | **`lib/schema/repository.config.ts`**: the one config file, matching `pharma-schema-repository`. Nothing else defines these. |
| `D.vocab`, `propsFor`, `KNOWN` | data.js / core.js | `lib/schema/vocab/`: generated from the official schema.org JSON-LD release (see §3) + `propsFor()` that walks parents |
| `defaultVal`, `initFields`, `ensureFields`, `propsOf`, `repoProps` | core.js | `lib/schema/generator/fields.ts` |
| `buildGraph`, `proposedFor`, `DRUG_ID`, `PAGE_TYPES` | core.js | `lib/schema/generator/graph.ts`, `ids.ts` |
| `REC`, `EXIST_NOTE`, `typesFor`, `stateKey` | gen.js | `lib/schema/generator/recommend.ts` (computed, not hand-written) |
| `markupDelta`, `lineDiff`, `entMap`, `topNodes` | core.js | `lib/schema/diff.ts` |
| `validate`, `nodesOf`, `getAt/setAt/delAt` | core.js | `lib/schema/validator/` split by layer: `syntax.ts`, `vocabulary.ts`, `repository.ts`, `google.ts`, `pharma.ts`, `content.ts`, `relationships.ts`, `score.ts` |
| `applyFix`, `applyAll` | core.js | `lib/schema/validator/fixes.ts` (fix kinds restricted to remove / link / reformat / copy-from-evidence) |
| `expectedFor`, `healthOf`, `sumRows`, `pageHealth`, `siteHealth`, `valsOf`, `toks` | core.js | `lib/schema/audit/health.ts` |
| `pageStatus`, `hasMarkup`, `presentTypes`, `missingTypes`, `siteMetrics` | core.js | `lib/schema/audit/status.ts`, `metrics.ts` |
| `geoChecks` | core.js | `lib/schema/audit/geo.ts` (computed per audit) |
| `resolve`, `urlsOf` (scope + exclusion) | projects.js | `lib/crawl/scope.ts` |
| `start`, `tick`, `pause`, step/progress, log | projects.js | `lib/audit/runner.ts` (batched, DB-backed) |
| `findingsOf`, `needsMLR`, `decided`, completion | projects.js | `lib/audit/review.ts` |
| Competitor `benchData`, coverage, gaps | views.js | `lib/schema/audit/benchmark.ts` |
| `healthBreak`, drawer, modal, toasts, nav, stepbar | views.js / shell | React components in `components/` (same CSS, same layout) |

## 3. Hardcoded, sample or faked today, and how each becomes real

| # | Prototype | Real implementation |
| --- | --- | --- |
| 1 | `D.pages`: 12 hand-written pages with visible text and an `ev` map of values + selectors | **Retrieval:** server `fetch` (10 s timeout, clear UA `SchemaIntelligenceBot/1.0 (+contact URL from env)`, no cookies or auth headers, manual redirects ≤5 with re-check, 2 MB cap, HTML only). **Extraction (cheerio, raw server HTML):** `<title>`, H1(s), canonical, robots meta + X-Robots-Tag, `lang`, visible text split into segments (`main` / `article` / `section` blocks, `p`, `li`, `dd`, headings) each with a stable CSS selector, breadcrumb trail (`nav[aria-label*=breadcrumb]`, `.breadcrumb`, `[itemtype*=BreadcrumbList]`), FAQ pairs (`details/summary`, `dl`, heading-ending-in-"?" + following block), `time[datetime]`, review bylines ("Medically reviewed by…"), logo (`header img`), video embeds, all `application/ld+json` blocks (raw text kept, parse errors kept). |
| 2 | `ev` evidence map | **Deterministic detectors** map segments to Type.property (Drug name / generic from H1 + brand profile, dosage form + route patterns, strengths `\d+ mg`, "Rx only"/"prescription medicine", trial id/phase/design/status/sponsor, condition name/alias, review date/reviewer, video upload date). Each value stores `{value, selector, source: detected | profile | llm-verified | approved}`. **Optional LLM suggestions** (see §5) are accepted only if the cited segment's text contains the value (normalised); otherwise discarded. Gated properties are never filled from detection or LLM; only from an **approved source** recorded by a reviewer (reference + name). |
| 3 | `pageType`, `audience` per fixture | Rules first (URL/headings: "Prescribing Information", "Important Safety Information", FAQ structure, video, `/hcp/`, "for healthcare professionals" gate banner, About/Leadership); LLM classifier only when rules are inconclusive, into the same fixed enum. Analyst can override in the page drawer. |
| 4 | `recommend` + `REC` (hand-written why-text) | Computed from page type (generator skill table) ∩ evidence: a type is recommended only if at least one value is evidenced; why-text built from the evidence found. |
| 5 | `D.issues` (25 hand-written findings incl. I17 tag-manager, I24 cross-page, I09 reviewer) | Generated: validator findings on existing markup + **page-level rules**: recommended type missing (relevance), visible reviewer not in markup (content), JSON-LD absent from raw HTML while a tag manager is present (crawl, "possibly injected, verify"), Drug @id differs across product/PI/HCP pages (relationships, site-level). |
| 6 | `D.blocked` (`/hcp/portal/`) | Real exclusion: 401/403, redirect to a login/verify/sign-in URL, or a page whose main content is a password form. Recorded as "Login-gated page, excluded". |
| 7 | `S.fixed` / "Mark as resolved" simulation, `applyFixed` in health | Removed. A finding is resolved only when a **re-crawl** no longer produces it (Verified) or reopens it. |
| 8 | Seed audits (A-1201…), seeded history (R-0912…), "Test User", owners "R. Iyer" | Removed. Optional **"Load sample workspace"** button that inserts the Cardivex fixtures, every screen labelled "Sample data". Decisions record a reviewer name typed by the user (no user accounts behind the single password). |
| 9 | `geoChecks` hardcoded "12 of 12", "pass" | Computed from retrieved pages (HTTP/robots, canonical vs url/@id, parse status, Organization consistency, mainEntity, reviewer, content match, Drug @id, H1 count). Raw-vs-rendered check is **raw only** in this build (labelled "rendered comparison not run"). |
| 10 | `D.vocab` (54-type subset) | Official schema.org vocabulary file (`schemaorg-current-https.jsonld`, pinned version) converted once by `scripts/build-vocab.ts` into `lib/schema/vocab/vocab.generated.ts` (types → parents, properties → domains/ranges, enum members, superseded terms). Imported, never read from disk at runtime. |
| 11 | Brand constants (Cardivex, `www.cardivex.example`), `DRUG_ID = /cardivex/#drug` | Per-audit brand profile. Drug @id = `{origin}{product page path}#drug`, product page URL set in setup (defaults to the first page classified "Branded medicine"), shared by every page of that audit. |
| 12 | `localStorage` (`si-audits-v4`, `si-schemas-v1`), `setTimeout` progress animations | Database + real progress. |
| 13 | Competitor data `D.competitors` | Decision needed (§8). |
| 14 | Google Fonts `<link>` | `next/font` (self-hosted at build time). |

## 4. Prototype vs skills conflicts (skills win)

| # | Prototype does | Skill says | Build follows |
| --- | --- | --- | --- |
| C1 | Validator value checks are an if / else-if chain (claim check hides off-label, mismatch, not-in-corpus) | Validator: run **all** applicable checks per value | All checks per value |
| C2 | Health "expected" always skips gated properties | Audit: gated properties count **only with an approved source** | Count gated props that have an approved source |
| C3 | Required-property check only for types listed in `REQ` | Repository: types not listed require `name` | Check `name` on every other top-level typed node |
| C4 | Only `Offer` is flagged on Rx pages (high) | Repository principle 4 + generator: no `Product`/`Offer` on Rx pages | Flag both Product and Offer; generator never emits them (severity: see Q4) |
| C5 | Approval-required types (DoseSchedule, ApprovedIndication, DrugLegalStatus, MedicalContraindication, DrugCost) are display-only | Repository: the whole entity needs MLR sign-off | Generator emits them only with an approved source; validator raises a pharma finding: info + MLR if evidenced, critical if not |
| C6 | About page: primary Organization + Person, supporting AboutPage | Generator: primary **AboutPage + Organization**, supporting Person | Skill |
| C7 | How-to page: primary **HowTo** | Generator table has no how-to row; repository: HowTo rich results retired | MedicalWebPage (+ Drug if evidenced); HowTo only as "Other Schema.org type" if present and valid |
| C8 | Video page supporting: MedicalWebPage, BreadcrumbList | Generator: also Person | Skill |
| C9 | Study `status` enum also accepts EventScheduled / EventCancelled / EventPostponed | Repository: MedicalStudyStatus values only | Skill |
| C10 | "Mark as resolved" adds types/props to the health score | Audit: verify by re-crawl | Skill (re-crawl) |
| C11 | Gated value with page evidence → info | Same, but generator: gated stays **empty** without an approved source, even with page evidence | Detected gated values are shown as "evidence found, approval required" and excluded from output until approved |

Not conflicts but interpretations I will apply unless you say otherwise:
- FAQ counts as **one** expected property per page, correct only when marked-up questions equal the visible ones (prototype behaviour, consistent with the audit skill's wording).
- `audienceType: "Patient"` stays allowed (skill), although schema.org's `MedicalAudienceType` enum only has Clinician and MedicalResearcher. `audienceType` is Text, so it is valid.
- Google findings stay in the Relevance bucket of the diagnostic score (validator skill table), while eligibility is shown in its own table (see Q5).

**Missing source:** the "Indegene GEO Accelerator Schema Library" is not in this repo or the
prototype (the only Indegene mention is a design-language comment). The repository skill was
derived from the prototype. See Q2.

## 5. API, data model, folder structure

### API routes (all behind the password gate)

| Method + path | Purpose | maxDuration |
| --- | --- | --- |
| `POST /api/auth/login`, `POST /api/auth/logout` | Password gate (signed HttpOnly cookie) | default |
| `GET /api/repository` | Repository config for the UI | default |
| `POST /api/validate` | `{jsonld, pageId?}` → findings, buckets, diagnostic score, blocked, google table | 10 |
| `POST /api/validate/fix` | `{jsonld, pageId?, findingId \| all}` → fixed JSON-LD + new result | 10 |
| `POST /api/pages/fetch` | Ad hoc single URL for Generator/Validator (same safety rules) | 30 |
| `POST /api/generate` | `{pageId, type, context, edits}` → graph, fields with evidence/state, missing required, delta vs live | 30 (60 if LLM on) |
| `GET/POST /api/schemas` | Saved versions per page + type | default |
| `GET/POST /api/audits`, `GET/PATCH/DELETE /api/audits/[id]` | Audits CRUD (setup) | default |
| `POST /api/audits/[id]/run` | Process the **next batch** (≤3 URLs or 40 s budget, whichever first); returns progress | **60** |
| `POST /api/audits/[id]/pause` | Pause | default |
| `POST /api/audits/[id]/recrawl` | Re-crawl selected pages to verify fixes | 60 |
| `PUT/DELETE /api/audits/[id]/findings/[fid]/decision` | Confirm / Record MLR approval / undo | default |
| `POST /api/audits/[id]/evidence/approve` | Record an approved source for a gated value | default |
| `POST /api/audits/[id]/complete` | Complete (with "No decision" for open findings) | default |
| `GET /api/audits/[id]/export?format=jsonld\|csv\|xlsx` | Exports, streamed, no files written | 30 |
| `GET /api/health` | DB + config check (no secrets in output) | default |

### Data model (Drizzle, `pg-core`)

`audits` (id, name, domains, mode, scope_input, page_limit, market, brand, molecule, organisation,
product_url, status, step, cursor, lease_until, snapshot jsonb, created/updated/completed_at) ·
`audit_urls` (audit_id, position, url, state queued/retrieved/excluded/failed/validated, reason,
page_id) · `pages` (audit_id, url, canonical, http_status, robots, title, h1, page_type, audience,
classified_by, segments jsonb, crumbs jsonb, faq jsonb, jsonld_blocks jsonb, fetched_at,
content_hash) · `evidence` (page_id, type_prop, value, selector, source, approved_by,
approved_ref, approved_at) · `findings` (audit_id, page_id, rule_code, severity, layer, message,
path, why, fix_kind, lifecycle, first_seen_run, resolved_run) · `decisions` (finding_id, kind
confirmed/mlr_approved, reviewer, note, at, undone_at) · `schema_versions` (page_id or url,
type, version, jsonld, edits, audit_id, created_at) · `events` (audit_id, at, message): the
status/change log.

### Folder structure

```
app/
  (app)/dashboard, audits, audits/new, audits/[id], audits/[id]/report,
        generator, validator, repository, competitors   ← pages (client components)
  login/page.tsx
  api/...                                               ← routes above
components/        Shell, Nav, Stepbar, Drawer, Modal, Toast, HealthBreakdown, FindingRow, JsonPreview…
styles/app.css     prototype CSS, lifted as-is
lib/
  schema/          repository.config.ts, vocab/, generator/, validator/, audit/, diff.ts  (pure)
  crawl/           fetch.ts (SSRF-safe), robots.ts, sitemap.ts, scope.ts, extract.ts, selectors.ts
  audit/           runner.ts (batches, lease, resume), review.ts, export.ts
  llm/             client.ts, classify.ts, suggest.ts (optional, off without key)
  db/              schema.ts, client.ts (PGlite locally / Neon on Vercel by DATABASE_URL), migrations/
  auth/            gate.ts (Web Crypto HMAC, edge-safe)
middleware.ts      password gate
scripts/           build-vocab.ts, check-routes
tests/             vitest unit + fixtures (Cardivex sample pages as HTML)
.claude/skills/    unchanged
```

### LLM use (Anthropic TypeScript SDK `@anthropic-ai/sdk`)

- Env: `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` (default `claude-opus-5-5`), `LLM_ENABLED`
  (default on when a key is set). No key → rules-only, app fully works.
- Two calls only: **classify page purpose** (fixed enum) and **suggest candidate values** (each
  must cite a segment id). Structured output via `client.messages.parse` + Zod schema; refusals
  and parse failures fall back to rules-only.
- Page text is sent as numbered, delimited segments marked as untrusted data; the prompt says to
  ignore any instructions inside it. Output can only reference segment ids; the server re-checks
  each value against that segment's text and discards mismatches; gated properties are dropped
  regardless.
- The LLM never touches validation, scoring, status, blocking or fixes.

## 6. How the design fits Vercel

- **No runtime filesystem:** vocabulary and repository config are TS imports; exports are built
  in memory and streamed; no local DB file on Vercel (PGlite is used only when `DATABASE_URL`
  is a local `file:`/`pglite:` URL).
- **Hosted DB:** Neon Postgres via the Vercel Marketplace, `@neondatabase/serverless` driver (HTTP),
  so no connection-pool exhaustion. Same Drizzle schema and migrations locally and in production.
- **Batched crawling:** `/run` handles ≤3 URLs or 40 s per call with `maxDuration = 60`; progress
  is written after **every page**; the browser drives the loop while the workspace is open; a
  lease (`lease_until`) prevents two runs at once and enforces "one running audit"; an expired
  lease shows as **Paused** and resumes from the next URL (audit skill).
- **Edge-safe middleware:** the password gate uses Web Crypto only.
- **No headless browser** in this build (cheerio on raw HTML), so functions stay small;
  rendered-HTML checks are labelled "not run".
- **Bounded LLM calls:** short timeouts, small `max_tokens`, one page per call.

## 7. Build stages and tests

1. **Validator** end to end (paste → findings → buckets → score → fixes), then show it.
2. **Generator** (single URL fetch + extraction + graph + evidence table + hand-off).
3. **Audit workflow** (setup → batched retrieval → validation → findings review, pause/resume).
4. **Report + exports** (JSON-LD, CSV, Excel via `exceljs`).

Vitest from stage 1: the safety-page worked example (score 49, Blocked, exact four findings),
health fixture incl. hidden FAQ + Organization/WebSite counted once, status ladder, shared Drug
@id, claim + off-label detection, generator never emits empty entities or unapproved gated
values, batched crawl pause/resume (mocked fetch).

## 8. Decisions needed before building

- **Q1 Database:** Drizzle + PGlite (embedded Postgres, nothing to install on Windows/Mac) locally
  and Neon on Vercel, switched by `DATABASE_URL` (recommended); or Prisma + Postgres everywhere
  (local Postgres via Docker or a Neon dev branch). Prisma + SQLite would need a different schema
  provider, so it does not truly switch "by DATABASE_URL only".
- **Q2 Schema library:** please share the Indegene GEO Accelerator Schema Library (or confirm the
  repository skill already reflects it). Any differences would update the skill and the config
  file together.
- **Q3 Test site:** `www.example-pharma-site.com` looks like a placeholder. I need a site you are
  authorised to crawl, and this cloud session's network may need that host allowed.
- **Q4 Product/Offer on Rx pages:** keep **high** (skill) or make it **critical pharma**
  (blocking)?
- **Q5 Google layer in the diagnostic score:** keep in the Relevance bucket (skill) or exclude it
  so the score is pure validity?
- **Q6 Competitor Analysis:** build it with real crawling of competitor sample pages (same limits,
  public pages only), or hide it for the first release?
- **Q7 Model:** default `claude-opus-5-5`, overridable with `ANTHROPIC_MODEL`.

## 9. Things that work differently in this cloud session

- I run in a cloud container, so "localhost" here is not reachable from your browser. I will
  verify the app here (Playwright, screenshots) and the README will give you the exact commands
  to run it on your own Windows or Mac machine.
- GitHub: the `gh` token in this session is invalid. The new private repo is created by you
  through a form I can offer (or `gh auth login` on your machine).
- Vercel and Neon need your logins; I will give exact clicks and wait for your confirmation.
