---
name: pharma-schema-generator
description: Generate evidence-backed JSON-LD (@graph) for one pharma web page - pick the schema type the page supports, fill each property from visible content or the approved brand profile, leave gated medical properties empty, link entities by stable @id and hand off to validation. Use for "generate schema", "write JSON-LD for this page", "add Drug / MedicalCondition / MedicalTrial markup".
---

# Pharma Schema Generator

Produces the same output as the Schema Generator in `index.html` (`buildGraph`, `proposedFor`,
`defaultVal`; logic document section 7). Load **pharma-schema-repository** first for required
properties, gated properties and enumerations.

## Inputs

- Page URL, `<title>`, H1, visible text, visible breadcrumb trail, visible FAQ pairs, existing JSON-LD
- Approved brand profile: brand name, molecule (generic name), organisation legal name, market, domain
- Audience: Patient, Clinician (HCP-gated page) or General

## Step 1: Choose types from page purpose

Classify the page, then recommend types the content supports:

| Page | Primary | Supporting (only if evidenced) |
| --- | --- | --- |
| Corporate homepage | Organization, WebSite | WebPage |
| Branded medicine | MedicalWebPage, Drug | Organization, BreadcrumbList, MedicalCondition |
| Prescribing information | MedicalWebPage, Drug | DrugStrength, Organization, BreadcrumbList |
| Safety information (ISI) | MedicalWebPage, Drug | BreadcrumbList |
| Disease education | MedicalWebPage, MedicalCondition | Person (reviewer), BreadcrumbList, MedicalTest |
| FAQ | FAQPage | MedicalWebPage, BreadcrumbList |
| Clinical study (HCP) | MedicalWebPage, MedicalTrial | Drug, MedicalCondition, Organization, BreadcrumbList |
| HCP dosing resource | MedicalWebPage, Drug | DrugStrength, BreadcrumbList |
| Video | VideoObject | MedicalWebPage, Person, BreadcrumbList |
| Leadership / about | AboutPage, Organization | Person |
| Savings / access | WebPage | Organization, BreadcrumbList (never Product/Offer) |

Label each recommended type against the live markup: **Missing · recommended** (content supports
it, markup lacks it), **Present · valid**, **Present · needs correction**, or
**Present · not recommended** (e.g. Offer on an Rx page).

When generating a single selected type "in context", also add the page node (`MedicalWebPage`,
or `WebPage`/`AboutPage` for General-audience pages), `WebSite`, `Organization`, and
`BreadcrumbList` (not on the homepage).

## Step 2: Fill each property (precedence)

1. **Detected:** value found in visible content. Record the source (CSS selector or location).
2. **Page defaults:** a page node's `url` is the canonical URL; its `name` is the `<title>`.
3. **Pre-filled:** from the approved brand profile only: Organization.name/url, WebSite.name/url,
   Drug.name (brand), Drug.nonProprietaryName and Drug.activeIngredient (molecule).
4. **Approval required (gated):** left empty unless an approved source exists.
5. Otherwise **empty**. Never fill a value by inference.

Manual edits are marked **Edited**; keep the original value so it can be restored.

**Drop any type that has no detected value at all.** Exceptions: page types, Organization,
WebSite, BreadcrumbList and FAQPage. Never output empty entities.

## Step 3: Build the @graph

Output one object: `{"@context": "https://schema.org", "@graph": [...]}`. Stable @id scheme:

| Node | @id |
| --- | --- |
| Organization | `{BASE}/#organization` (one per site) |
| WebSite | `{BASE}/#website` (`publisher` → organization) |
| Drug | `{BASE}/{product path}#drug`: the **same @id on every page** (product, PI, HCP) |
| Page node | `{page url}#webpage`, `isPartOf` → website |
| MedicalCondition | `{page url}#condition` |
| MedicalTrial / MedicalStudy | `{page url}#study` |
| VideoObject | `{page url}#video` (`publisher` → organization) |
| Reviewer Person | `{page url}#reviewer` |
| BreadcrumbList | `{page url}#breadcrumb` |
| Other types | `{page url}#{type lowercased}` |

Linking rules:
- Page `mainEntity` → Drug if present. MedicalCondition goes in `about` when a Drug exists,
  otherwise in `mainEntity`. A study goes in `about`. A video is `mainEntity` if nothing else is.
- `Drug.manufacturer` → `{"@id": organization}`, never plain text.
- `DrugStrength` nests in `Drug.availableStrength`: one object per listed strength (split on
  `;` or `,`), numeric `strengthValue`, `strengthUnit`, and `activeIngredient` from the Drug.
- MedicalWebPage: `medicalAudience: {"@type":"MedicalAudience","audienceType":...}`;
  `lastReviewed` (ISO date); `reviewedBy` → reviewer Person.
- FAQPage `mainEntity`: Question / acceptedAnswer pairs, **only the visible pairs, verbatim**.
- MedicalCondition lists: `riskFactor` → MedicalRiskFactor[], `signOrSymptom` →
  MedicalSignOrSymptom[], `typicalTest` → MedicalTest.
- Trial: `trialDesign` and `status` as full schema.org URLs; `sponsor` → organization @id when it
  is the brand's organisation.
- **BreadcrumbList is built from the visible breadcrumb trail**, not from the URL. Fall back to
  URL segments only when no trail exists.
- `prescriptionStatus` → `https://schema.org/PrescriptionOnly` or `.../OTC`.
- Strip null and empty values before output.

## Step 4: Report and hand off

- Report the changes against the live markup: new entity, type changed, added, changed,
  removed, entity removed.
- List any required properties still missing. Do not fill them; ask for approved content.
- Show an evidence table: property → value → source → state (Detected / Pre-filled / Edited / Approval required).
- Always run **pharma-schema-validator** on the result before calling it ready. Status
  stays "Human review required"; MLR review is needed for any gated or approval-type content.
- Saved versions are numbered per (page, type), and an unchanged save is not a new version.

## Never

- Add dosing, indications, warnings, efficacy or pricing without approved evidence.
- Add Product/Offer to a prescription-medicine page.
- Copy questions, claims or values that are not visible on the page.
- Publish. Output is a draft for analyst and MLR review.
