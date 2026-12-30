# Pharma schema rule categories by site type

Every schema type and property the agent adds falls into one of six rule categories. The common base applies to every site, and each site type adds its own rules on top. Line numbers refer to pharma-medical-schema-library.md (v1.1).

## Rule categories

| Rule category | What it means | Example | Library source |
| --- | --- | --- | --- |
| Must-have | Essential schema or property for the relevant page type | On a Drug product page, Drug.name is present to identify the medicine. | P0 tier (line 70); profile must-haves (lines 384–417) |
| Should-have | Recommended for completeness and richer context | Add Drug.brand or manufacturer to give product context. | P1 tier (line 71) |
| Optional | Applicable only when relevant content exists | Add Drug.image if a product image is on the page. | P2 and P3 tiers (lines 72–73) |
| Conditional | Applicable only when a defined condition is met | Add availableStrength only when the page lists the strengths. | Rules with “where shown” or “only if” (lines 386, 395, 431–435) |
| Restricted | Requires SME or MLR validation before implementation | Add Drug.pregnancyWarning or other safety text only after checking it against the approved product information. | Guardrails R1 to R11 (lines 127–137) |
| Not allowed | Never added, even if the page content suggests it | No Review or AggregateRating on a prescription Drug. | Profile “Forbidden” column (lines 384–417) |

Note on the approved use (indication): indication is not a property of Drug (line 1144). The library puts it on a MedicalTherapy item instead (line 1154), but the live Schema.org page for that type doesn’t list it either. Until the SME decides (SME question 1), treat the approved use as Restricted and keep it in Drug.description, copied word for word (line 1131).

## Common to every site

These apply on every site before any site-type rules are added. Source: base profiles, lines 374–380.

| Rule category | Schema or property | Note |
| --- | --- | --- |
| Must-have | WebSite | The site and its name. Once per site, linked from every page. |
| Must-have | Organization | Full on the home page; other pages link to it by @id. |
| Must-have | Page type (WebPage or a more specific type) | One per page, chosen by what the page is for. |
| Must-have | @id, url, name, inLanguage, publisher, isPartOf | On every page item (line 376). |
| Must-have | about / mainEntity | The one main topic of the page (line 113). |
| Should-have | Organization.logo, Organization.sameAs | Logo and links to official profiles such as Wikidata or LinkedIn. |
| Should-have | ImageObject | Main image of the page (P1, line 977). |
| Conditional | BreadcrumbList | On every page below the home page. |
| Conditional | ContactPoint for medical information and side-effect reporting | On pharma company sites that mention a product (lines 377, 432). |
| Conditional | MedicalWebPage with medicalAudience, lastReviewed, reviewedBy, dateModified | On any page whose main content is medical (line 378). Dates must match the page. |
| Conditional | LocalBusiness type with address, phone, map location, hours | On hospitals, clinics, pharmacies and labs (line 379). |
| Conditional | Product + Offer with price, currency, stock, barcode | On sites that sell products (line 380). |
| Optional | HealthTopicContent with hasHealthAspect | Tags which side of a topic the page covers, such as symptoms or dosing (P2, line 1020). |
| Optional | SpeakableSpecification, SiteNavigationElement, SearchAction | Low value; use only if clean. |
| Restricted | identifier with the approval (job) code | Optional internal convention; confirm with MLR (R11, line 137). |
| Not allowed | aspect | Out of date; use HealthTopicContent instead (line 997). |
| Not allowed | MedicalWebPage on careers, legal or cookie pages | Dilutes the medical signal (line 2959). |
| Not allowed | Any value not visible on the page | Core rule (line 100). |

## Drug properties on a product page

This applies to a branded prescription drug page. Sources: Drug properties, lines 1092–1142; brand profile required fields, line 494.

| Rule category | Property | Note |
| --- | --- | --- |
| Must-have | name | Brand plus generic name, such as “Examplimab (examplitide)”. |
| Must-have | nonProprietaryName | Generic name. |
| Must-have | prescriptionStatus | PrescriptionOnly or OTC. |
| Must-have | legalStatus | Approval and market, such as “Approved by the FDA, United States”. |
| Must-have | prescribingInfo | Link to the full prescribing information or SmPC. |
| Must-have | manufacturer | Links to the company Organization by @id. |
| Should-have | proprietaryName, brand | Brand name and the separate Brand item. |
| Should-have | activeIngredient, dosageForm, administrationRoute | Copied from the label. |
| Should-have | drugClass, isProprietary | Pharmacological class; true for a branded drug. |
| Should-have | sameAs | Wikidata, DrugBank, DailyMed or EMA page for the exact product. |
| Should-have | subjectOf | Links the prescribing information document. |
| Optional | image | Approved product or pen image. |
| Optional | isAvailableGenerically, labelDetails, relevantSpecialty | When the facts are on the page. |
| Conditional | availableStrength (DrugStrength) | When the page lists strengths; one entry per strength. |
| Conditional | clinicalPharmacology | Doctor pages only, where the page shows it. |
| Conditional | interactingDrug | When the page lists drug interactions. |
| Conditional | relatedDrug | For a biosimilar’s reference product, or another form of the same drug. |
| Conditional | study | When the page shows the pivotal trial. |
| Conditional | rxcui | US drugs only. |
| Restricted | description (approved use) | Copied word for word from the label; MLR checks it. |
| Restricted | warning | Boxed warning text exactly as approved (R3). Must-have once validated. |
| Restricted | doseSchedule, maximumIntake | Must match the current label for that country. |
| Restricted | pregnancyWarning, breastfeedingWarning | Use label text (R8). |
| Restricted | foodWarning, alcoholWarning, overdosage, mechanismOfAction | Label wording only. |
| Restricted | code and identifier (ATC, NDC, application number) | Needs SME and MLR agreement, because codes are rarely visible on the page (SME question 21). |
| Restricted | MedicalTherapy with contraindication, adverseOutcome, seriousAdverseOutcome | Holds the risks for fair balance (R2); MLR checks every value. |
| Restricted | offers, DrugCost | Only with Legal approval, kept in sync with the live price (R7). |
| Not allowed | indication on Drug | Not a property of Drug (line 1144). |
| Not allowed | review, aggregateRating | No ratings on prescription drugs (R6). |
| Not allowed | pregnancyCategory letters on current US labels | The A, B, C, D, X letters were replaced (R8, line 2958). |
| Not allowed | prescriptionStatus or approved legalStatus on a trial drug | Investigational drugs aren’t approved (line 1383). |

## Brand site for patients

A branded prescription drug site for the public, allowed in the US and New Zealand only. Code BRAND-DTC; sources: lines 394, 479–497. MLR approves.

| Rule category | Schema | Note |
| --- | --- | --- |
| Must-have | Common base, plus MedicalWebPage with medicalAudience: Patient | Who reviewed the page and when. |
| Must-have | Drug | The page’s main topic, with the must-have properties above. |
| Must-have | DigitalDocument | The prescribing information or Medication Guide. |
| Must-have | ContactPoint for side-effect reporting | Required on product sites (R9). |
| Should-have | MedicalCondition | The approved condition, with its medical and everyday names. |
| Should-have | Brand | The brand as its own item. |
| Should-have | VideoObject | With safety information in the transcript. |
| Should-have | FAQPage | No Google display since May 2026, but AI tools can read it. |
| Optional | HowTo | Pen or injection steps, copied from the Instructions for Use. |
| Optional | Service | Patient support programme. |
| Optional | HealthTopicContent | Tags symptoms, dosing, side effects and so on. |
| Conditional | MedicalCondition.possibleTreatment linking to the drug | Only for the approved use, with the risks on the same page (R1, R2). |
| Conditional | MedicalTrial | Only completed trials for the approved use (line 676). |
| Restricted | MedicalTherapy with risks | All contraindications and side-effect values checked by MLR. |
| Restricted | Approved use, boxed warning, dose, pregnancy text | Word for word from the label. |
| Restricted | Offer or price | Only with Legal approval (R7). |
| Not allowed | Review, AggregateRating | No ratings on prescription drugs (R6). |
| Not allowed | MayTreatHealthAspect | Suggests an unapproved use (R1). |
| Not allowed | medicalAudience: Clinician | This site is for patients. |
| Not allowed | Links to the unbranded disease site, or to trial drugs | R4; line 676. |

## Brand site for doctors

The same brand, for healthcare professionals. Code BRAND-HCP; source: line 395. Everything on the patient brand site applies, with these changes. MLR approves.

| Rule category | Schema | Note |
| --- | --- | --- |
| Must-have | MedicalWebPage with medicalAudience: Clinician | On a separate URL from patient pages (line 1839). |
| Must-have | Drug | As on the patient site. |
| Should-have | DoseSchedule, DrugStrength | Dosing and strengths in detail. |
| Should-have | MedicalTrial, MedicalScholarlyArticle | Trials and published papers behind the efficacy data. |
| Should-have | MedicalCondition with pathophysiology, epidemiology, differentialDiagnosis | Disease detail for doctors (line 609). |
| Optional | Table | Dosing or results tables. |
| Optional | Event | Doctor webinars, with the promotional sponsor stated. |
| Conditional | clinicalPharmacology | Only where the page shows it (line 395). |
| Conditional | Doctor content open to crawlers | Only behind a dismissible pop-up, not a login (line 1845). Hard-gated pages are noindex. |
| Restricted | Efficacy figures, dose, risks | Checked against the label by MLR. |
| Not allowed | Same as the patient brand site | Ratings, unapproved uses, MayTreatHealthAspect. |

## Disease awareness site

An unbranded site about the disease, with no product. Code PAT-AWARE; sources: lines 403, 516–526, 1273–1279. MLR approves as disease awareness.

| Rule category | Schema | Note |
| --- | --- | --- |
| Must-have | Common base, plus MedicalWebPage with HealthTopicContent | Audience Patient; reviewer and review date. |
| Must-have | MedicalCondition | The page’s main topic. |
| Should-have | signOrSymptom, riskFactor, typicalTest | Symptoms, risk factors and tests. |
| Should-have | code, sameAs for the disease | ICD or SNOMED code; MeSH or MedlinePlus links. Codes depend on SME question 21. |
| Should-have | FAQPage, VideoObject | Disease questions and patient education. |
| Optional | DigitalDocument | A doctor discussion guide. |
| Optional | MedicalRiskCalculator | Risk check tools (PAT-TOOLS). |
| Optional | Anatomy and lifestyle types | When the page covers them. |
| Conditional | possibleTreatment | Only drug classes (DrugClass) or lifestyle changes (LifestyleModification). |
| Restricted | publisher or sponsor naming the company | Check with Regulatory first (line 684; SME question 17). |
| Restricted | A drug class with only one product in it | It may point to the brand (SME question 18). |
| Not allowed | Drug, Brand, or any product @id | R4; RULE-NO-PRODUCT, line 427. |
| Not allowed | possibleTreatment linking to a product | Turns the page into promotion. |
| Not allowed | Brand sameAs links | Same reason. |

## Corporate site

The company’s main site. Code CORP-GLOBAL; sources: lines 386, 463–477. Corporate Comms and Legal approve, plus MLR when a product is named.

| Rule category | Schema | Note |
| --- | --- | --- |
| Must-have | Common base, plus Corporation + MedicalOrganization | The company is the main topic. |
| Must-have | legalName, logo, sameAs, contactPoint, publishingPrinciples | Legal name matches the “Manufactured by” line on the label (line 907). |
| Should-have | Person for leaders | With job titles, on About and leadership pages. |
| Should-have | address, Place, subOrganization | Head office and country companies. |
| Should-have | brand | Portfolio brands. |
| Should-have | tickerSymbol, leiCode | For listed companies. |
| Optional | NewsArticle, Event, ItemList, CollectionPage | News, earnings calls, therapy-area and portfolio hubs. |
| Optional | JobPosting, Report | Careers and annual or ESG reports. |
| Conditional | Drug as a short stub | Only name, generic name, manufacturer, prescribing information link, approval status and sameAs (line 470). |
| Conditional | MedicalTherapy with approved use | Only if the page carries full safety information (line 471). |
| Conditional | Trial drugs on pipeline pages | Marked “Investigational. Not approved by any regulatory authority.” (line 1383). |
| Restricted | Any product claim | Needs MLR review. |
| Not allowed | Review, AggregateRating on a Drug | Lines 473–474. |
| Not allowed | Another market’s label facts | On country company sites (CORP-AFFILIATE, line 387). |

## Clinical trials site

Trial registry and recruitment pages. Code MED-TRIALS; sources: lines 401, 1362–1383. Clinical Operations and Legal approve.

| Rule category | Schema | Note |
| --- | --- | --- |
| Must-have | Common base, plus MedicalWebPage | Usually audience Patient. |
| Must-have | MedicalTrial | The page’s main topic. |
| Must-have | identifier | NCT or EU CT number from the registry. |
| Must-have | status | Must match the registry (RULE-TRIAL-SYNC, line 435). |
| Must-have | sponsor | The company, linked by @id. |
| Should-have | trialDesign | Randomized, double-blinded, placebo-controlled and so on. |
| Should-have | healthCondition, studyLocation | Disease studied and countries. |
| Should-have | studySubject | The trial drug, marked investigational. |
| Should-have | sameAs | Link to the ClinicalTrials.gov or CTIS record. |
| Optional | FAQPage, ContactPoint | Who can join and how to contact the study team. |
| Conditional | ResultsAvailable status | Only once results are posted on the registry (line 1668). |
| Conditional | Trial phase in name or alternateName | There is no phase field (line 1381). |
| Restricted | Investigational wording and eligibility text | Must match ethics-approved recruitment material. |
| Not allowed | phase property | Not in Schema.org (line 2957). |
| Not allowed | prescriptionStatus, approved legalStatus or possibleTreatment on the trial drug | RULE-INVESTIGATIONAL, line 429. |
| Not allowed | Efficacy or safety claims for the trial drug | Line 401. |

## Medical information site

Prepared answers to doctors’ questions, with no promotion. Code MED-INFO; sources: lines 398, 499–514. Medical Information approves.

| Rule category | Schema | Note |
| --- | --- | --- |
| Must-have | Common base, plus MedicalWebPage with medicalAudience: Clinician | Except the portal home page, which is a plain WebPage (line 607). |
| Must-have | DigitalDocument | The prepared answer (standard response document) is the main topic. |
| Must-have | citation, lastReviewed, reviewedBy, dateModified | References and review details (line 512). |
| Should-have | ContactPoint for medical information | How to ask a new question. |
| Should-have | Drug as a short stub | Name, generic name, manufacturer, prescribing information link (line 506). |
| Should-have | MedicalScholarlyArticle | Papers cited in the answer, with DOI. |
| Optional | FAQPage, ContactPage | Common questions and the request form. |
| Conditional | Answers about unapproved uses | Only behind a login and noindex, with no unapproved-use links in the schema (RULE-OFFLABEL-SRD, line 434). |
| Restricted | Every medical value in the answer | Checked by medical review. |
| Not allowed | MedicalTherapy with indication, possibleTreatment, Offer | Lines 508–510. |
| Not allowed | Promotional properties | Line 398. |

## OTC and device sites

Over-the-counter medicines (CONS-OTC, line 406) and medical devices (CONS-DEVICE, line 408). Consumer or device regulatory teams approve.

| Rule category | Schema | Site | Note |
| --- | --- | --- | --- |
| Must-have | Drug with prescriptionStatus: OTC, plus Product | OTC | activeIngredient, warning, barcode (gtin). |
| Must-have | Offer with price, currency, stock | OTC | Kept in sync with the live price (RULE-PRICE-SYNC, line 436). |
| Must-have | MedicalDevice (+ Product) | Device | The page’s main topic. |
| Must-have | identifier (UDI-DI, 510(k) or CE number), legalStatus | Device | Clearance details. |
| Should-have | brand, image, doseSchedule | OTC | Directions from the Drug Facts label. |
| Should-have | HowTo, DigitalDocument | Device | Instructions for Use, copied exactly. |
| Optional | Review, AggregateRating | OTC | Only where policy and local rules allow. |
| Optional | VideoObject | Both | Product or how-to videos. |
| Conditional | Offer | Device | Consumer devices sold online only. |
| Restricted | description, warning | OTC | Only what the Drug Facts label says. |
| Restricted | indication, contraindication, adverseOutcome | Device | Values must match the cleared use. The library lists indication on MedicalDevice (line 1221), but the live Schema.org page doesn't, so confirm the field first. |
| Not allowed | Claims beyond the Drug Facts label | OTC | Line 406. |
| Not allowed | Claims beyond the cleared or CE intended use | Device | Line 408. |

## Hospital and clinic sites

Hospitals, clinics, pharmacies and labs. Codes PROV-SYSTEM and PROV-CLINIC; sources: lines 410–413, 528–536. The clinical content committee approves.

| Rule category | Schema | Note |
| --- | --- | --- |
| Must-have | Common base, plus Hospital, MedicalClinic, Pharmacy or DiagnosticLab | The location is the main topic. |
| Must-have | address, telephone, geo, openingHoursSpecification | Must match the Google Business Profile (RULE-NAP, line 437). |
| Must-have | medicalSpecialty, availableService | What the hospital treats and offers. |
| Should-have | IndividualPhysician | Each doctor, with medicalSpecialty, usNPI and hospitalAffiliation. |
| Should-have | department (MedicalClinic) | Departments and centres. |
| Should-have | ProfilePage | Doctor bio pages. |
| Optional | MedicalProcedure, MedicalTest, MedicalTherapy, MedicalCondition | Service and condition pages. |
| Optional | Event, JobPosting | Health talks and careers. |
| Conditional | isAcceptingNewPatients | Clinics, when the page says it. |
| Conditional | MedicalTrial | Only where the hospital is a study site (line 610). |
| Conditional | availableTest with LOINC code | Labs (line 413). |
| Restricted | Doctor details (NPI, specialty, affiliation) | Must match the source system (RULE-CLINICIAN-DATA, line 438). |
| Not allowed | Physician for an individual doctor | Use IndividualPhysician (line 2966). |
| Not allowed | Branded drug promotion | Line 410. |
| Not allowed | Self-review stars on the clinic itself | Google doesn’t show them (line 411). |
