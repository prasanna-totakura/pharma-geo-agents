# Schema Intelligence: localhost vs final UI, gap and bug list

**For Claude Code.** Compare the running app (`http://localhost:3000`) with the reference prototype `Schema_Intelligence__fixed_.html` (the "final UI"). Fix the items below in priority order. The final UI is the source of truth for layout, wording and behaviour. Where this list says "final UI", look at the function or section named in that HTML file.

Tested 18 Dec 2026 by starting fresh audits from **New audit**:

| Test audit | Scope | Why it was chosen | Result |
|---|---|---|---|
| `https://www.repatha.com/` | Single page | Has **no** JSON-LD (checked in the browser: 0 `ld+json` blocks) | 0 findings, health 0% (0 ÷ 7) |
| `https://www.pfizer.com/` | Domain, limit 4 | Has Organization + ContactPoint JSON-LD | HTTP 403 on fetch, 0 pages, but status still "Review pending" |
| `https://www.keytruda.com/` | Domain, limit 4 | Has 5 separate JSON-LD blocks (Substance ×2, MedicalWebPage, MedicalAudience, WebSite) with known problems | 4 URLs "done", only 3 shown; 5 findings; health 33% (4 ÷ 12) |

---

## P0: Wrong or missing results (fix first)

### 1. Pages with no markup produce 0 findings and a meaningless 0% health
- **Repro:** Single-page audit of `https://www.repatha.com/`. Findings tab = 0, Critical = 0, health = "0% · 0 correct ÷ 7 expected".
- **Expected (final UI):** A page with no structured data is a finding in itself. See `D.issues` I13 ("No structured data on clinical study page", severity High, layer Relevance). Every recommended type that is missing must also become a finding (type `adds:[...]`), e.g. "Generic WebPage markup; no Drug main entity" (I06), "MedicalCondition entity missing" (I08), "No BreadcrumbList" (I07).
- **Fix:** In the audit validation step, for every page create:
  - one **High** finding "No structured data on this page" when no JSON-LD is found, and
  - one finding per missing recommended type (primary = High, supporting = Medium/Low), with the evidence that justifies it ("H1 names Repatha (evolocumab)…").
- Findings count, Critical/High KPIs, the MLR queue and the Dashboard must update from these.

### 2. Schema health shows "0%" when nothing can be measured
- **Repro:** Pfizer audit (0 pages) shows "0% · 0 correct ÷ 0 expected". Dashboard "Latest" card picks the livdelzi single-page audit and shows "0% · 0 correct ÷ 0 expected properties".
- **Expected:** When `expected === 0`, show "–" with the text "Not measured: no pages analysed", not 0%. The Dashboard should use the latest completed audit **that analysed at least one page** (final UI: `window.lastAudit()` uses audits with a `snap`).
- Also add the **"How is this calculated?"** link under the health number on the audit page, dashboard and validator. It opens the breakdown modal (final UI: `healthBreak()` / `explainHealth()`): correct ÷ expected, coverage, accuracy, and a per-property table **Property · What the page shows · What the markup says · Status (Correct / Present but wrong / Missing)**. Site-wide Organization/WebSite are counted once.

### 3. Failed audits end in "Review pending"
- **Repro:** Pfizer domain audit: log says "Skipped https://www.pfizer.com/: HTTP 403", 0 pages analysed, yet status = "Review pending" and the earlier Pfizer run shows "Completed".
- **Expected:** If 0 pages were analysed, status = **"Failed"** (or "No pages retrieved") with the reason ("Start URL returned HTTP 403: the site blocks automated retrieval"). Do not allow "Complete review" and do not count it on the Dashboard. Also show it in the Pages tab instead of "No pages analysed yet."
- Note: robots/sitemap step reported "Sitemap: 0 URL(s) found" for Pfizer; check whether the sitemap fetch also got a 403 and log it.

### 4. Page count mismatch: "4 analysed" but only 3 pages listed
- **Repro:** Keytruda audit. URLs & log lists 4 URLs as `done` (`/`, `/qlex/`, `/non-muscle-invasive-bladder-cancer/clinical-trial-results/`, `/melanoma/`). Header says "4 analysed". Pages tab shows 3 rows; GEO readiness says "3 page(s) retrieved". Projects list says 3 pages.
- **Expected:** One source of truth for the page list. The clinical-trial-results page is missing from the Pages tab and from scoring. Find where it is dropped (likely a page with no JSON-LD, or a dedupe/canonical issue) and include it.

### 5. Page type / audience classification is wrong, so "Missing types" are wrong
This is the main reason the missing schema types look vague. The recommendations are driven by the page type, and the page type is often wrong.

| Page | Classified as | Should be | Missing types shown | Should recommend |
|---|---|---|---|---|
| repatha.com `/` | HCP resource · Clinician | Branded medicine (consumer homepage) · Patient | MedicalWebPage, Drug | MedicalWebPage, Drug, MedicalCondition (high LDL cholesterol), Organization (Amgen), WebSite |
| keytruda.com `/` | Corporate homepage · General | Branded medicine · Patient (its own markup says `audienceType: Patient`) | Organization | Drug (it uses Substance), Organization, link MedicalWebPage → Drug via `mainEntity` |
| keytruda.com `/qlex/` | FAQ · Patient | Branded medicine · Patient | **None** | Drug, MedicalWebPage, Organization, BreadcrumbList |
| keytruda.com `/melanoma/` | Other · General ("No rule matched") | Disease education · Patient | Organization | MedicalWebPage, MedicalCondition (Melanoma), Drug (reference by `@id`), BreadcrumbList if visible |

**Fix the classifier:**
- Use stronger signals in this order: existing JSON-LD types and `medicalAudience`; brand name / INN in `<title>` and H1 (e.g. "®", "(evolocumab)" → Branded medicine); ISI section presence; URL path patterns (`/hcp/`, `/clinical-trial`, `/faq`, `/savings`, `/cost`, `/side-effects`, condition names); HCP gate banner text ("for healthcare professionals") for Clinician.
- A "Leaving this site / HCP site" interstitial in the HTML is **not** an HCP signal. Repatha was likely classified as HCP because of the hidden "You are about to go to a website for healthcare professionals" modal (it is one of 4 H1s on the page). Ignore hidden modals and exit interstitials.
- Never fall back to "Other" → `WebPage` + `Organization` for a pharma brand site. Default to Branded medicine or Disease education based on content, and show the reason.

**Make "Missing types" specific (final UI: `REC` in gen.js):** For every recommended type, show
- state tag: **Missing · recommended** / **Present · needs correction** / **Present · valid** / **Present · not recommended**,
- **Why recommended:** the evidence sentence from the page ("H1 names KEYTRUDA QLEX (pembrolizumab and berahyaluronidase alfa-pmph)"),
- **Current markup:** what exists and what is wrong ("Substance is used; a marketed medicine should be Drug").
Show existing types next to missing ones, not "None".

### 6. The validator does not load the existing (live) markup
- **Repro:** From an audit, click **Validate** on any Keytruda page, or click **"Validate live markup"** in the generator. The validator opens with the right page selected but the JSON-LD box is **empty**.
- **Expected (final UI `validator()`):** Load the page's live JSON-LD into the box automatically and validate it immediately. Add the **"Load live markup"** and **"Open in generator"** buttons next to the page selector. When there are several `<script type="application/ld+json">` blocks, combine them into one `@graph` for display and validation, and say how many blocks were found.

### 7. Existing schema is not shown anywhere
- No place in the audit shows the JSON-LD that is already on the page.
- **Expected (final UI):**
  - **Pages tab:** add a **"Current markup"** column listing the types present (chips), like `presentTypes()`.
  - **Page detail drawer:** clicking a page row opens a drawer with tabs **Issues · Schema health · Markup · Evidence** (final UI `drawPD()`). The **Markup** tab shows **Current markup** (live JSON-LD, syntax-highlighted) and **Recommended markup** one above the other.
  - **Generator:** show the live JSON-LD and a **"Changes vs live markup"** list (New entity / Added / Changed / Removed), final UI `markupDelta()` / `deltaHtml()`.

### 8. Validator misses real problems (tested with keytruda.com homepage markup)
Pasted the live homepage markup with page context `https://www.keytruda.com/`. Result: diagnostic 91, only 2 findings (a name mismatch and "top level is an array"). Missing checks:
- **Substance used for a marketed medicine.** Flag: "Use Drug when a specific marketed medicine is the main subject" (this is already the Repository rule for Substance).
- **`recognizingAuthority: "Merck"`** as plain text. It should be an Organization, and it means the authority that recognises the entity (e.g. a regulator), not the manufacturer. Flag as content/relationships issue; suggest `manufacturer` → Organization `@id`.
- **Approval/indication claim in markup:** `description: "FDA-APPROVED TO TREAT CERTAIN TYPES OF CANCER…"` and the same text as `MedicalWebPage.name`. Add "FDA-approved", "approved to treat", "indicated for" to the pharma claim check and route to **MLR** (it currently says MLR queue 0).
- **Unlinked entities:** 5 blocks with no `@id`, no `mainEntity`/`about`, no Organization, and `MedicalAudience` as a top-level node instead of `MedicalWebPage.medicalAudience`. Relationships scored 100%; it should not.
- **Wrong value type:** `geographicArea` is a sentence; it expects an AdministrativeArea.
- **Duplicate entities:** two Substance nodes on the same URL with no `@id`.
- Google eligibility table lists only MedicalWebPage and MedicalAudience; Substance and WebSite are missing from it.

### 9. GEO readiness passes checks that were not tested
- **Repro:** Keytruda audit, GEO readiness 70%. "Main entity declared: **Pass** · No key medical pages in scope" (wrong: the audit has branded medicine, clinical trial and disease pages). "Review transparency: **Pass** · No visible review information found".
- **Expected:** Use **N/A** (not counted) when a check does not apply; never Pass by default. Fixing #5 will also make "key medical pages" detectable.

### 10. Generator builds a breadcrumb from the URL and flags its own output
- **Repro:** Generator for `/melanoma/` builds BreadcrumbList `Home › "APPROVED FOR CERTAIN PEOPLE WITH EARLY-STAGE THROUGH ADVANCED MELANOMA"` from the URL and a heading, then its own validation flags `"Home" not found in visible content`.
- **Expected (final UI + Repository rule):** Build BreadcrumbList **only from a visible breadcrumb trail** (`nav.breadcrumb`, `[aria-label*=breadcrumb]`). If none is visible, do not generate it and explain why. Never use a claim headline as a breadcrumb name.
- The draft also downgrades the page to `WebPage` while the live markup has `MedicalWebPage`. Never generate a less specific type than the live markup.

---

## P1: Layout bugs

### 11. Audit Pages table is broken: text wraps one letter per line
- **Repro:** Any audit → Pages tab (seen on Repatha and Keytruda). Column widths measured: Page 33px, Schema health 60px, Diagnostic 29px, Missing types 45px, while the Page type `<select>` takes 187px. Page paths and titles render vertically letter by letter; header labels wrap ("D-i-a-g-n-o-s-t-i-c").
- **Expected (final UI):** No table, no horizontal scroll. Use the grid rows from the final UI (`.pgh` / `.pgr`: Page · Current markup · Health score · Status), stacking to labelled rows under 900px. Move the page-type selector into the page drawer (or make it a compact chip with an edit button).

### 12. Repository page uses a cramped table
- "Google" column wraps to "No featur e". **Expected (final UI):** search box + category filter, one card per group, expandable `details` per type with Required / Recommended / Approval required chips and **"Open example in Schema Generator"**.
- Remove the internal wording "Version 1 follows the four project skills; items marked for review should be checked against the Indegene GEO Accelerator Schema Library" from the user-facing intro.

---

## P2: Features in the final UI that are missing on localhost

**New audit**
- Missing: **Project name**, **Market** (United States / United Kingdom / Germany), **Domains in scope** (comma-separated), scope **Full domain (sitemap)** with a sitemap URL field, **Save as draft**. Brand profile fields are present but hidden until expanded; final UI shows Brand name and Generic name (INN) openly.
- Validation messages from the final UI (`commit()`): "Enter at least one domain in scope", "Enter no more than 50 URLs", "Sitemap URL: outside the domains in scope".

**Audit workspace (final UI `work()`)**
- **4-step stepper:** Setup · Page retrieval · Schema validation · Findings review, with per-step progress.
- **Run card** with progress bar, **Pause / Resume** and "Progress is saved after every page".
- **Findings review** grouped into **Requires MLR approval** and **Technical review**, with the "Where these findings come from / What to do" explainer, decision progress bar ("x of y decisions recorded · n awaiting MLR"), and per finding: Page link, check layer, **Recommended fix**, **Fix in Schema Generator** button. Localhost shows "Confirm (fix) / Accept risk", which is fine to keep, but the recommended fix and the MLR/Technical grouping are missing.
- **Complete audit** with the "Complete the audit with open findings?" confirmation, **Save and exit**, **Run again**, **Delete draft**.
- **Audit setup** and **Activity log** collapsible sections.
- KPI row in the final UI: Schema health (hero) · Critical issues · Coverage of key schema types · Schema opportunities · Pages validated. Localhost "Critical findings 0 / 2 high · 3 medium" is fine, but add **Schema opportunities** (count of missing recommended types) and **Pages validated**.

**Projects list (final UI `projects()`)**
- Filter chips with counts (All · In progress · Review pending · Drafts · Completed), search box, **Compare two reports** mode.
- Status column should show "Health **x%** · n critical" for completed audits. Localhost Critical column shows "–" for every real audit.

**Dashboard (final UI `dashboard()`)**
- KPIs: Schema health · Critical issues · Coverage of key schema types · Decisions pending (n MLR), plus a **Source:** line (audit name, domain, completed date, pages).
- **Needs attention** list with action buttons (Complete setup / Resume / Review findings / Open report).
- **Health trend** of full-domain audits for the same market, with change vs previous.

**Schema Generator (final UI `gen()`)**
- Searchable **schema type combobox**: "Recommended for this page" first (with why + current-markup note), then "Also in the current markup", then repository groups, then "Other Schema.org types · no repository guidance".
- **Purpose panel** for the selected type: description, Status, Why recommended, Search features, Repository rule, "x/y required values present".
- Values split into **Required / Optional / Approval-required**, read-only until **Edit values**, with source chips (Detected / Pre-filled / Edited / Approval required / Not found) and **Restore original**.
- **Connect to site entities** toggle.
- Preview: line marks for "new vs live markup" and "edited by you", **Edit JSON-LD**, **Saved versions** with Restore, and **Schema health if published** (correct ÷ expected) next to blocking-issue pills. Localhost shows only the diagnostic score.
- Context chips in the top bar (Project · Page · Schema type) and the sticky step footer (Previous / Validate schema).

**Schema Validator (final UI `validator()`)**
- Verdict block with **schema health %** and label (Does not parse / Blocked / Needs fixes / Valid with warnings / Ready for review), "Types found", **Changes vs live markup**, **Show changes** diff after fixes, "Schema health before your changes: x% → now y%", **Export JSON-LD**, live validation as you type, and the "How to implement" section.
- The page selector should list pages of the current project first, not every page of every audit (it currently mixes repatha, livdelzi, invokana, keytruda and the sample site in one list).

**Competitor Analysis**
- Missing from the nav. Final UI keeps it under **Optional** (domain inputs, coverage bars, "Gaps to close" with "Add in Schema Generator", implemented-types matrix). Low priority.

---

## Acceptance checks after the fixes
1. Single-page audit of `https://www.repatha.com/` shows at least 1 High finding ("No structured data"), lists MedicalWebPage, Drug, MedicalCondition, Organization as missing with evidence, classifies the page as Branded medicine · Patient, and health is a real number with the breakdown modal.
2. Domain audit of `https://www.pfizer.com/` ends as **Failed (HTTP 403)**, not "Review pending", and does not appear as "Latest" on the Dashboard.
3. Domain audit of `https://www.keytruda.com/` (limit 4) lists 4 pages; each page shows its current markup types; the drawer shows the live JSON-LD; `/qlex/` is not classified as FAQ; findings include "Substance used instead of Drug", the FDA-approved claim routed to MLR, and missing @id links.
4. **Validate** from an audit row opens the validator with the live JSON-LD already loaded and validated.
5. The Pages table has no vertical letter wrapping at 980px width.
