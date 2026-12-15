---
name: pharma-schema-validator
description: Validate pharma JSON-LD against syntax, Schema.org vocabulary, the Pharma Schema Repository, Google eligibility, visible page content and pharma compliance (gated properties, claims, off-label statements), with severities, safe auto-fixes, a weighted diagnostic score and a blocked status. Use for "validate this schema", "check this JSON-LD", "why is this page blocked".
---

# Pharma Schema Validator

Mirrors `validate()`, `applyFix()` and `applyAll()` in `index.html` (logic document section 8).
Rules come from **pharma-schema-repository**. Load it first.

## Input

JSON-LD text (a bare object, an array, or a `<script type="application/ld+json">` block, which is
extracted first and noted as info), plus, if known, the page: visible text, title, H1, detected
evidence values, breadcrumb trail, audience and the approved brand profile. Together these are
the **approved corpus**.

## Checks, in order

**1. Syntax**
- Not parseable → **critical**, stop and score 0. If a trailing comma precedes `}` or `]`, offer
  the fix "Remove trailing commas". Consumers discard the whole block.
- Top-level array → low (prefer one object with `@graph`).
- Missing `@context` → high (fix: add `https://schema.org`). A non-Schema.org context → medium.
  `http://schema.org` → low (fix: use https).

**2. Vocabulary** (per node, per `@type`)
- Unknown or misspelled type → high.
- A property not defined for the type or its parents → high (fix: remove it). Example: `dosage`
  on Drug.
- Where property data for a type is not loaded → info (do not guess).
- Value formats: URL properties (`url, thumbnailUrl, logo, contentUrl, embedUrl, item, sameAs`)
  must be absolute → medium. Dates (`datePublished, dateModified, uploadDate, lastReviewed,
  guidelineDate`) must be ISO `YYYY-MM-DD` → medium. `duration` must be ISO 8601 (`PT2M`) →
  medium. Enumerations (`prescriptionStatus`, `audienceType`) must use allowed values → medium.

**3. Repository rules** (top-level nodes only)
- A required property is missing → high. Offer an auto-fix only if every missing value is in the
  page evidence and none is gated. Otherwise say the value must come from approved content.

**4. Google eligibility** (reported separately as "Google eligibility"; **not part of the
diagnostic score** and never blocking)
- Missing Google-required properties → high. Auto-fill only from page evidence.
- Medical types → "Valid vocabulary; no Google rich result feature."

**5. Pharma screening** (critical findings here **block** the page)
- Gated property with no approved evidence → **critical** (fix: remove it). With evidence → info,
  "MLR review required before publishing".
- A promotional, comparative or absolute claim in any string → **critical** (fix: remove the
  property, or the whole Question if it is in an Answer).
- A `description` naming a disease the page does not → **critical** (possible off-label).
- `Product` or `Offer` on a prescription-medicine page (branded medicine, PI, safety, HCP dosing,
  savings/access) → **critical** (blocks; fix: remove the Product/Offer node).
- `pregnancyCategory` → medium (legacy categories).

**6. Content consistency**
- A value differs from the detected page value for the same Type.property → medium (fix: use the
  page value).
- A text value (`name, headline, nonProprietaryName, activeIngredient, alternateName,
  description, text, dosageForm, jobTitle`) is not found in the corpus → medium. For a `Question`
  → high, "Question not visible on the page" (fix: remove it).
- `medicalAudience.audienceType` other than Clinician on an HCP-gated page → high (fix: set it to
  Clinician).

**7. Entity relationships**
- The same `@id` defined more than once with conflicting names or types → high (fix: merge into
  one node, preferring the page's evidenced organisation name).
- An `@id` reference that is not defined anywhere → medium. Defined on another page of the site →
  info.
- `manufacturer` given as plain text → medium (fix: link to `{"@id": organization}`).
- Several unlinked Organization nodes with different names → medium.

Run **all** applicable checks on each value, never just the first match (logic doc section 11).

## Severity, score and status

Severity weights: critical 100, high 50, medium 25, low 10, info 0.

Each finding takes its weight off one of five buckets, each starting at 100 (minimum 0):

| Layer → bucket | Weight |
| --- | --- |
| syntax → Syntax | 20% |
| vocabulary → Vocabulary | 20% |
| relevance, crawl, repository → Relevance | 15% |
| content, pharma → Content consistency | 30% |
| relationships → Relationships | 15% |

Google-layer findings are not scored: they appear only in the Google eligibility report.

**Diagnostic score** = Σ bucket × weight, rounded. This is an internal diagnostic, not a search
or AI score.

**Blocked** = any critical finding in the pharma layer. A blocked page cannot be
implementation-ready, whatever its score.

Sort findings critical → info. For each one give: severity, layer, message, JSON path
(`@graph › 1 › dosage`), why it matters and the fix (if safe).

## Auto-fixes

- Apply one fix, then re-validate. "Fix all" repeats the first fixable non-info finding up to 40
  times and stops when nothing changes.
- Fixes may only **remove**, **link**, **reformat** or **copy a value from page evidence**. Never
  invent a value to clear a finding.

## Worked example (fixture: safety page)

Input: Drug with `description: "Cardivex treats high blood pressure and is the safest choice for
your heart."`, `dosage: "Take one tablet daily"`, `manufacturer: "Velora Pharma"`.

Findings: critical pharma (claim "safest"); high vocabulary (`dosage` is not a property); high
repository (missing nonProprietaryName and activeIngredient); medium relationships (plain-text
manufacturer). Buckets: syntax 100, vocabulary 50, relevance 50, content 0, relationships 75 →
**score 49, Blocked**.

Validated with the safety page as context, the off-label check also fires on the same
description ("high blood pressure" is not on the page): a second critical pharma finding.
The Content bucket is already 0, so the score stays 49, Blocked.

Always end with: "Human review required. MLR approval is needed where gated or approval-type
content is present. Full vocabulary validation is a separate step if only a subset was checked."
