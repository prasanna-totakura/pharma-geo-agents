# Schema Intelligence: pharma structured-data agent

Audit a pharma website's JSON-LD, score its schema health, generate evidence-backed markup and route
findings to technical and MLR review. Everything runs on your own computer: an embedded database and
no cloud service. The Claude API is optional.

> **Human review required.** The app never publishes anything. Every generated value comes from the
> page itself or the approved brand profile. Gated medical values (warnings, indications, dosing,
> contraindications) stay empty until MLR approval.

## Run locally in 5 minutes

### 1. Prerequisites

- **Node.js 22 LTS** (20.9 or newer works). Download it from https://nodejs.org. Check your version with `node -v`.
- **Python 3.10 or newer** for the crawler. Download it from https://www.python.org/downloads/ (on
  Windows, tick "Add python.exe to PATH" in the installer). Check with `python3 --version` (Mac) or
  `py --version` (Windows). `npm run demo` installs the crawler's packages for you.
- **Git.** On a Mac it is installed with the Xcode command line tools (`xcode-select --install`). On Windows, use https://git-scm.com.

### 2. Clone and install

Until the app is merged into `main` (after production approval), it lives on the branch
`claude/focused-hawking-13mgt4`. Clone that branch: `main` is still empty.

**Mac (Terminal) and Windows (PowerShell): the same commands**

```bash
git clone --branch claude/focused-hawking-13mgt4 https://github.com/prasanna-totakura/pharma-geo-agents.git pharma-schema-intelligence
cd pharma-schema-intelligence
npm install
```

Check that you are in the right place: the folder must contain `package.json`.

### 3. Set up `.env.local` (optional)

`npm run demo` creates `.env.local` from `.env.example` the first time it runs. It also sets a random
`APP_PASSWORD` and prints it. You only need to edit the file if you want to:

- **choose your own password:** set `APP_PASSWORD=…`
- **turn on the optional AI assist:** set `ANTHROPIC_API_KEY=…`. Without a key the app runs on rules
  only, which is fine for the demo. The sidebar shows "AI assist off".

To create the file yourself instead: on a Mac run `cp .env.example .env.local`, and on Windows run
`copy .env.example .env.local`. `.env.local` is never committed.

### 4. Start

The command is the same on Mac and Windows:

```bash
npm run demo
```

This one command:

1. creates `.env.local` if it is missing;
2. sets up the Python crawler in `./.venv` (first run only; needs internet access to pypi.org);
3. sets up the local database in `./.data`;
4. loads the **SAMPLE** audit (a fictional brand, "Cardivex" by "Velora Pharma", served from a
   built-in test site, so no internet is needed);
5. builds the app (about a minute, first run only);
6. starts the app.

### 5. Open the app

Go to **http://localhost:3000** and sign in with the password printed in the terminal (it is also
in `.env.local`).

Stop the app with **Ctrl+C**. Run `npm run demo` again at any time: it reloads the sample and keeps
your own audits.

- `npm run demo -- --dev` starts the development server (hot reload) instead of the production build.
- If port 3000 is busy, run `PORT=3001 npm run demo` on a Mac, or `$env:PORT=3001; npm run demo` in
  Windows PowerShell.

### Troubleshooting

| Problem | Fix |
| --- | --- |
| "Port 3000 is in use" | Another copy of the app is running. Stop it with Ctrl+C, or use another port as above. |
| "Node … is too old" | Install Node 22 LTS, then run `npm install` again. |
| "Python 3.10 or newer was not found" or "The Python crawler is not set up" | Install Python (see Prerequisites), then run `npm run setup:crawler`. To use a specific interpreter, set `PYTHON` for the setup (or `PYTHON_CRAWLER` for the app). |
| A live site can't be audited | You need internet access. Corporate proxies are supported through `HTTPS_PROXY`. Some sites block bots or build their pages with JavaScript; the audit reports that. |
| You want to start from scratch | Stop the app, delete the `.data` folder, then run `npm run demo`. |

## What it does

| Screen | What you get |
| --- | --- |
| **New audit** | Choose a single page, a URL list or a whole domain (the domain of the URL is the scope). Pages are fetched in small batches; you can pause and resume. |
| **Audit workspace** | Per page: status (Blocked – medical conflict, Critical errors, Needs work, …), **schema health**, **diagnostic score**, missing types and approval-gated values with their source section. Findings come with review decisions, and there are GEO readiness checks and an activity log. |
| **Schema Generator** | Builds an evidence-only JSON-LD `@graph` for one page. Every value shows its CSS selector or source. Gated values show "Approval required" plus the section they came from. |
| **Schema Validator** | Checks syntax, Schema.org vocabulary, repository rules, content and pharma compliance. It offers safe fixes and a Google eligibility table, which is shown separately and not scored. |
| **Report and exports** | A printable report (print or save as PDF), an Excel workbook (8 sheets, including the MLR queue), a findings CSV and JSON-LD drafts. |
| **Pharma Schema Repository** | The rule source: in-scope types, required properties, gated properties, Rx page types and controlled values. |

### The two scores (always labelled)

- **Schema health** = correct properties ÷ expected properties. "Expected" means properties that the
  page's own content or the approved brand profile supports. Gated properties count only once approved.
- **Diagnostic score** = weighted validator buckets: syntax 20%, vocabulary 20%, relevance 15%,
  content and pharma 30%, relationships 15%. It is an internal diagnostic, not a search ranking.
  Google eligibility is never part of it.
- A page is **Blocked** whenever a critical pharma finding is open, whatever its score. Critical pharma
  findings include Product/Offer markup on a prescription-medicine page, promotional claims and
  possible off-label statements.

### Safety rules built in

- **Evidence first.** Dosage, indications, safety, approvals, dates, prices and authors are never
  invented; without evidence the property is left out.
- **Gated values come only from clearly labelled sections.** A heading or label must match, for example
  "Important Safety Information", "Warnings", "Indications and Usage", "Dosage and Administration" or
  "Contraindications". An indication sentence is never taken as a warning, and the reverse. If the
  match is unclear, the value stays empty.
- **No Product/Offer on prescription-medicine pages.**
- **Auto-fixes** only remove, link, reformat or copy a value from page evidence.
- **Crawling** (Python: httpx, lxml, protego, extruct) covers public pages only:
  - robots.txt is respected;
  - there is a 10-second timeout and a page limit;
  - login pages are skipped and no credentials are sent;
  - localhost, private and internal addresses, cloud metadata hosts and non-web schemes are refused,
    including after redirects; without a proxy, the resolved IP addresses are checked again when connecting;
  - when a site can't be reached, the reason is shown in plain language (DNS, refused connection,
    timeout, certificate, network or proxy setting, bot protection, off-domain or maintenance redirect).
- **Page text is treated as untrusted data**, including any text sent to the optional LLM.
- **Decisions are review records.** A finding resolves only when a re-crawl no longer shows it.

## Configuration (`.env.local`)

| Variable | Default | Notes |
| --- | --- | --- |
| `APP_PASSWORD` | set by `npm run demo` | Password gate. Without it, production mode refuses access and dev mode runs open with a warning. |
| `ANTHROPIC_API_KEY` | empty | Optional. Turns on page-type suggestions and candidate values (always verified against the page). |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-5` | Model used for the optional AI assist. |
| `DATABASE_URL` | empty | Empty means the embedded database in `./.data`. A `postgres://` URL means a hosted Postgres such as Neon (used later for Vercel). |
| `CRAWL_PAGE_LIMIT` | `25` | Default page limit for domain audits. |
| `CRAWL_USER_AGENT` | `SchemaIntelligenceBot/0.1 …` | Sent with every request. |
| `PYTHON_CRAWLER` | empty | Empty means `./.venv`. Set a path to another Python interpreter that has `crawler/requirements.txt` installed. |
| `FEATURE_COMPETITORS` | `false` | Competitor analysis is not built in v1. |

## Developer commands

```bash
npm test             # all tests (validator, crawler and SSRF guard, generator, health, audit, review, exports); includes the Python crawler tests
npm run setup:crawler  # create ./.venv and install the Python crawler packages (crawler/requirements.txt)
npm run test:crawler   # the Python crawler's own unit tests only
npm run lint         # TypeScript check
npm run build        # production build
npm run dev          # development server (run npm run seed:sample first for the sample)
npm run seed:sample  # reload the SAMPLE audit (stop the app first: the local database allows one process)
```

Project layout: `app/` (pages and API routes), `lib/schema/` (repository rules, validator, generator,
health), `crawler/` (the Python crawler: safe fetch, robots.txt, sitemaps, extraction, failure reasons), `lib/crawl/`
(bridge to the Python crawler, classification, evidence, labelled sections), `lib/audit/`
(batched runner, summary, GEO checks, exports), `lib/db/` (Drizzle schema), `tests/` (fixtures are
the fictional Cardivex site), `.claude/skills/` (the agent skills these rules come from),
`prototype/` (the original static prototype) and `docs/`.

## Known limitations (v1)

- **Rules are based on the four project skills.** They have not yet been checked against the Indegene
  GEO Accelerator Schema Library; see "Items to check" below.
- **Pages built by JavaScript can't be read.** The crawler reads the HTML the server sends. Pages whose
  content or JSON-LD is added by JavaScript or a tag manager show as having almost no text or no
  markup, and the GEO "Raw HTML availability" check flags them. Microdata is read too (converted to
  JSON-LD for validation); RDFa is not.
- **Bot protection can block crawling.** Some sites block automated requests, or redirect off-domain
  (for example the www.eliquis.com homepage). Those URLs are excluded with the reason shown.
- **Gated-section extraction is in English** and relies on clear headings or labels. Unlabelled safety
  text is deliberately left empty.
- **Competitor analysis is not built** (`FEATURE_COMPETITORS=false`).
- **Single user, no accounts.** The app is protected by one shared password.

### Items to check against the Indegene GEO Accelerator Schema Library

1. The in-scope type list and grouping (`lib/schema/repository.config.ts`, `REPO_GROUPS`).
2. Required properties per type (`REQUIRED`).
3. The gated-property list and the approval-type entities (`GATED`, `APPROVAL_TYPES`).
4. Page types treated as prescription-medicine pages for the Product/Offer block (`RX_PAGE_TYPES`).
5. The claim and disease word lists used for claim and off-label screening (`CLAIM_RE`, `DISEASE_RE`).
6. Recommended types per page type (`lib/schema/pageTypes.ts`).
7. Section headings that may supply gated values (`lib/crawl/sections.ts`).
