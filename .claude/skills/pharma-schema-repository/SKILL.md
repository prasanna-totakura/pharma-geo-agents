---
name: pharma-schema-repository
description: The single rule source for pharma structured data - which Schema.org types are in scope, their required, recommended and approval-gated properties, enumerations, claim screening and Google eligibility. Load it before generating, validating or auditing pharma JSON-LD, and whenever a decision depends on "is this type or property allowed, required or gated?".
---

# Pharma Schema Repository

The Schema Generator, Schema Validator and audit all read the rules in this file. Do not
duplicate or vary them in other skills; change them here. The logic is the same as
`REPO_GROUPS`, `REQ`, `REPO_APPROVAL`, `D.gated`, `D.enums`, `D.claimWords` and `D.google` in
`index.html` (see `docs/schema-intelligence-logic.html`, section 4).

**Rule source:** the Pharma & Medical Schema Library (`docs/pharma-medical-schema-library.md`).
Recommended types per page type follow its Part 21 mapping; the validator enforces its guardrails
R2 (fair balance), R4 (no Drug on unbranded pages), R6 (no ratings on Rx Drug) and R9 (AE
ContactPoint on the Organization). The code copy is `lib/schema/repository.config.ts` and
`lib/schema/pageTypes.ts`.

## Core principles

1. **Evidence first.** Every value traces to visible page content (with a CSS selector or
   location) or to the approved brand profile. Never invent dosage, indications, efficacy,
   safety, approvals, dates, prices or authors. If there is no evidence, leave the property out.
2. **Gated medical properties** (list below) are left empty unless an approved source exists.
   With page evidence they still need MLR review before publishing. Without evidence they block
   the page.
3. **Markup describes visible content only.** No hidden FAQ questions, no statements the page
   does not make, no promotional or comparative language.
4. **No commercial offers on prescription-medicine pages.** A savings or copay programme is a
   `WebPage`, not `Product`/`Offer`. `Product` or `Offer` markup on a prescription-medicine page
   (branded medicine, prescribing information, safety information, HCP dosing, savings/access)
   is a **critical pharma finding and blocks the page**.
5. **Schema.org validity is not Google eligibility.** Report them separately. Google findings
   are shown as "Google eligibility" only and never change the diagnostic score.

## Repository groups (37 types)

| Group | Types |
| --- | --- |
| Product & drug identity | Drug, DrugClass, DrugStrength, Substance, DigitalDocument |
| Dosing, indications & safety | MedicalTherapy, DoseSchedule, ApprovedIndication, DrugLegalStatus, MedicalContraindication |
| Disease education & diagnostics | MedicalCondition, MedicalSignOrSymptom, MedicalRiskFactor, MedicalTest, DiagnosticProcedure |
| Clinical trials & evidence | MedicalTrial, MedicalObservationalStudy, MedicalScholarlyArticle, MedicalGuideline, Dataset |
| HCP & patient content | MedicalWebPage, MedicalAudience, FAQPage, VideoObject |
| Organizations, clinicians & reviewers | Organization, Person, MedicalOrganization, MedicalClinic, Physician |
| Savings & patient access | WebPage, Service, DrugCost, ContactPoint |
| Website structure & navigation | WebSite, BreadcrumbList, CollectionPage, AboutPage |

Any other Schema.org type is "Other Schema.org types": allowed, but without repository guidance.

**Approval-required types** (the whole entity needs MLR sign-off): DoseSchedule,
ApprovedIndication, DrugLegalStatus, MedicalContraindication, DrugCost.

## Required properties

| Type | Required |
| --- | --- |
| Drug | name, nonProprietaryName, activeIngredient |
| DrugStrength | strengthValue, strengthUnit |
| DrugClass, Substance, ApprovedIndication, DrugLegalStatus, MedicalContraindication | name |
| DoseSchedule | doseValue, doseUnit |
| MedicalCondition, MedicalSignOrSymptom, MedicalRiskFactor, MedicalTest, DiagnosticProcedure, MedicalGuideline | name |
| MedicalTrial | name, identifier, status |
| MedicalObservationalStudy, MedicalStudy | name, status |
| MedicalScholarlyArticle, Article | headline |
| Dataset | name, description |
| MedicalWebPage, WebPage, FAQPage, CollectionPage, AboutPage, WebSite, Organization | name, url |
| MedicalAudience | audienceType |
| VideoObject | name, thumbnailUrl, uploadDate |
| Person, MedicalOrganization, MedicalClinic, Physician, HowTo | name |
| DrugCost | costCategory, costCurrency |
| ContactPoint | contactType, telephone |
| BreadcrumbList | itemListElement |

Types not listed require `name`.

## Generator fields (recommended, beyond required)

- **MedicalWebPage:** medicalAudience (enum), lastReviewed (date), reviewedBy
- **Drug:** proprietaryName, dosageForm, administrationRoute, prescriptionStatus (enum).
  Gated: doseSchedule, warning, legalStatus
- **MedicalCondition:** alternateName, riskFactor, typicalTest, signOrSymptom. Gated: possibleTreatment
- **MedicalTrial:** phase, trialDesign, healthCondition, sponsor (status is an enum)
- **Organization:** legalName, logo, sameAs (URLs)
- **VideoObject:** description, duration (ISO 8601), contentUrl
- **Person:** jobTitle
- **MedicalTest:** usedToDiagnose. **DiagnosticProcedure:** procedureType
- **DrugLegalStatus:** applicableLocation. **ContactPoint:** areaServed
- **MedicalTherapy** (library C2 wrapper, linked to the Drug by @id): indication, contraindication,
  seriousAdverseOutcome, adverseOutcome (all gated; output only once approved).
- **DigitalDocument** (library H7, PI / Medication Guide): name, url, encodingFormat; about → Drug.
- **Service** (savings / support programme): name, serviceType, url; provider → Organization.
- **ContactPoint** (library A2 / R9): contactType "adverse event reporting", telephone, url, on the Organization.
- **MedicalGuideline:** guidelineDate; evidenceLevel (gated)

## Gated medical properties

`doseSchedule, warning, legalStatus, clinicalPharmacology, mechanismOfAction, pregnancyCategory,
pregnancyWarning, breastfeedingWarning, foodWarning, alcoholWarning, overdosage, interactingDrug,
contraindication, adverseOutcome, seriousAdverseOutcome, indication, maximumIntake,
possibleTreatment, drug, cost, costPerUnit, labelDetails`

Exception: `drug` on a `DrugClass` is not gated (it only lists class members).
`pregnancyCategory` also gets a warning: letter categories are legacy, so check current labelling rules.

## Enumerations

- **prescriptionStatus:** `PrescriptionOnly`, `OTC` (output as `https://schema.org/PrescriptionOnly`)
- **audienceType:** `Patient`, `Clinician`, `MedicalResearcher`
- **status (studies):** ActiveNotRecruiting, Completed, EnrollingByInvitation, NotYetRecruiting,
  Recruiting, ResultsAvailable, ResultsNotAvailable, Suspended, Terminated, Withdrawn
- **trialDesign:** Schema.org `MedicalTrialDesign` members, e.g. RandomizedTrial, DoubleBlindedTrial,
  PlaceboControlledTrial (output as full schema.org URLs)

## Claim screening

Treat a string value as a promotional, comparative or absolute claim (critical, blocks the page)
when it matches:

```
\b(?:(?:cure[sd]?|guarantee[sd]?|safest|safer|best|miracle|no side effects|works faster|better than|risk[- ]free|proven to)\b|100%)
```

Treat a `description` as a possible off-label statement (critical) when it names a disease
(blood pressure, hypertension, diabetes, cancer, heart failure, obesity, Alzheimer, asthma,
depression, stroke prevention, heart attack) that the page's visible content does not name.

## Google rich-result eligibility (separate from validity)

| Type | Feature | Required | Note |
| --- | --- | --- | --- |
| VideoObject | Video | name, thumbnailUrl, uploadDate | |
| BreadcrumbList | Breadcrumb | itemListElement | |
| FAQPage | FAQ (restricted) | mainEntity | Only for well-known government and health sites |
| Organization | Organization | none (logo, url, name, sameAs recommended) | |
| Article / BlogPosting / NewsArticle | Article | none (headline, image, datePublished, author recommended) | |
| Product | Product snippets | name | Not appropriate for prescription medicines |
| HowTo | Retired | none | Google no longer shows HowTo rich results |
| Drug, Medical*, DrugStrength, DrugClass, DrugCost | None | none | Valid vocabulary; no rich result |

## Type guidance (when a type applies)

- **Drug:** a specific medicine is the main subject; identity must be explicit.
- **DrugStrength:** a verified strength and unit are stated. A strength is not a dosing instruction.
- **ApprovedIndication:** explicit approval for the configured market. A trial alone is insufficient.
- **MedicalContraindication:** explicitly stated, not inferred from an adverse event.
- **MedicalCondition:** substantively described, not just mentioned. Never infer a diagnosis.
- **MedicalTrial:** one specific trial with identifier and status. No efficacy or approval claims.
- **MedicalScholarlyArticle:** an actual article, not a promotional summary of one.
- **FAQPage:** questions and answers exactly as visible on the page.
- **MedicalOrganization / Physician / Hospital:** care providers, not the manufacturer (use Organization).
- **Patient:** blocked for personal records; never collect patient identifiers.
- **MedicalEntity / MedicalIntangible:** fallback parent types only when no specific subtype fits.
