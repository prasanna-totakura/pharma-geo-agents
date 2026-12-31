# Demo script (about 10 minutes)

**Before the meeting:**

- Run `npm run demo` and sign in at http://localhost:3000 with the password from `.env.local`.
- Leave the terminal open.
- Check the laptop has internet access, which Part B needs. Part A works offline.

**The flow:** URL → audit → findings → generated JSON-LD → export.

- **Part A** uses the built-in **SAMPLE** site, so it always works.
- **Part B** repeats the flow on a live public site.

If the network is slow, present Part A only.

---

## Part A: the sample site (offline, always works)

### 1. Dashboard

Shows the latest audit's KPIs, the projects list and the pages that need attention.

**Point out:**

- **Two different scores, always labelled.**
  - *Schema health* = correct ÷ expected properties.
  - *Diagnostic score* = weighted validator buckets.
- **"Blocked pages."** A page is blocked whenever a critical pharma finding is open, whatever its score.
- The banner: **"Human review required · nothing is published automatically."**

### 2. Open the audit "SAMPLE · Cardivex (fictional site)"

**Point out:**

- **The SAMPLE label.** The brand is fictional.
- **The status bar.** It shows 5 pages analysed and 2 excluded. Open the *URLs & log* tab: one URL
  was disallowed by robots.txt and one was a login page, skipped by design.
- **The pages table.** Each page has a type, a status pill, schema health, a diagnostic score and its
  missing types.
- **The homepage is Blocked.** Its live markup has Product/Offer on a prescription-medicine page.
- **The safety page is Blocked with diagnostic score 49.** Its markup contains a promotional claim
  ("safest choice") and a possible off-label statement (high blood pressure).

### 3. Click the `/hcp/dosing` row to expand it

**Point out:**

- **The schema health breakdown.** Each expected property shows the evidence it is based on, what was
  found in the markup, and whether it is correct, wrong or missing.
- **The "Approval-gated values" box.** The indication, dose and contraindication values were found on
  the page. Each shows its **source section** (for example "Indications and Usage" or "Dosage and
  Administration") so MLR reviewers can see where it came from.
- **These values are left out of generated markup** until MLR approval.
- **Gated values come only from clearly labelled sections.** An indication is never taken as a
  warning; if a match is unclear, the value stays empty.

### 4. Findings tab

**Point out:**

- **The filter.** Click "Pharma / MLR".
- **Pharma findings need an MLR decision.** Click **MLR reject** on the "claim" finding and type a reason.
- **The page stays Blocked.** A decision is a review record; the finding clears only when a re-crawl no
  longer shows it.
- **Technical findings.** Show **Confirm (fix)** and **Accept risk**.
- **Undo.** Every decision can be undone until the review is completed.
- *Optional:* show the **GEO readiness** tab: 10 technical checks computed from the server HTML.

### 5. Pages tab → **Generate** on `/safety`

**Point out:**

- **Recommended types.** The page is a Safety information page, so MedicalWebPage and Drug are
  recommended.
- **Evidence table.** Every value shows where it came from:
  - a CSS selector on the page;
  - "Approved brand profile";
  - or **Approval required**, with the source section ("Important Safety Information").
- **The generated JSON-LD.**
  - The entities are linked by stable `@id`s: page → Drug (`mainEntity`), WebSite → Organization.
  - There is **no Product/Offer**, **no claim** and **no warning text** (it is not approved yet).
- **The draft validates at 100**, and it is not blocked.
- *Optional:* click **Record MLR approval** on `Drug.warning` and enter a job code. The warning now
  appears in the draft.
- Click **Open in Validator** to show the same draft in the validator.

### 6. Export

Go back to the audit and use the buttons at the top:

- **Report.** A printable summary. Click "Print / save as PDF".
- **Excel.** Show these sheets:
  - *Pages*;
  - *Findings*;
  - *MLR queue* (with source sections);
  - *JSON-LD drafts*.
- **JSON-LD.** Every draft is marked "DRAFT – not published", and gated values awaiting MLR are listed.

---

## Part B: a live public site (needs internet)

1. Go to **New audit** → **Single page** and enter `https://www.eliquis.com/eliquis/hcp/efficacy-safety`.
   Then click **Start audit**.
   - **Point out:** robots.txt is checked first. Only public pages are fetched, and no credentials
     are sent.
2. When it shows *Review pending*:
   - **Point out:** the page is classified as *Safety information* for clinicians.
   - **Point out:** it is marked **No markup**. The server HTML contains no JSON-LD, so schema health
     is 0 of 6 expected properties and the GEO check "Raw HTML availability" fails.
   - **Point out:** this is the opportunity. The missing types are MedicalWebPage and Drug.
3. Click **Generate** on the page.
   - **Point out:** the draft is built only from what is on the page, and it is ready for review and
     validation.
4. Export JSON-LD or Excel as in step 6.

*Optional, about 30 seconds:* run a **Domain** audit of `https://www.eliquis.com/eliquis.html` with a
page limit of 5.

- **Point out:** batches run with a progress bar, and **Pause/Resume** keeps the finished pages.
- **Point out:** the homepage is excluded because it redirects to another domain, with the reason
  shown in *URLs & log*.
- **Point out:** `/eliquis.html` is flagged as having almost no server-side text.

---

## If someone asks

- **"Does it invent anything?"** No. Values come from the page or the approved profile. Gated medical
  values stay empty until MLR approval, and the optional AI only proposes values that it can quote
  word for word from the page.
- **"Can it publish to our site?"** No. It produces drafts for human and MLR review.
- **"What about Google rich results?"** Eligibility is shown separately in the validator and is never
  part of the score.
- **"Why is a high score still Blocked?"** Any open critical pharma finding blocks the page, whatever
  the score.
