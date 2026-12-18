# Pharma and Medical Schema Library

**Structured Data, Technical SEO and GEO Reference for Pharma, Biotech, MedTech and Health Websites**

| Field | Value |
|---|---|
| Vocabulary baseline | Schema.org v30.1 (released 2026-09-16) |
| Google support baseline | Google Search Central documentation as of December 2026 |
| Syntax | JSON-LD only (`<script type="application/ld+json">`) |
| Scope | 7 site families and 30 site archetypes: corporate (global, affiliate, IR, newsroom, careers, ESG, science, B2B), pharma brand (DTC, HCP, access, non-US public product information), medical and scientific (medical information, medical affairs, education, trials, publications), patient and unbranded, consumer health and MedTech, healthcare providers, and the health information ecosystem |
| Version | 1.1 (2026-12-17) |
| Owner | GEO / Technical SEO |
| Review gate | Every schema change goes through MLR (Medical, Legal, Regulatory) review, same as visible copy |

---

## Table of Contents

- [Part 0. How to Use This Library](#part-0-how-to-use-this-library)
- [Part 1. Core Principles and Pharma Guardrails](#part-1-core-principles-and-pharma-guardrails)
- [Part 2. Website Taxonomy: How Pharma and Medical Sites Are Categorized](#part-2-website-taxonomy-how-pharma-and-medical-sites-are-categorized)
- [Part 3. Site Family Comparison](#part-3-site-family-comparison)
- [Part 4. Schema Profiles by Site Archetype](#part-4-schema-profiles-by-site-archetype)
- [Part 5. Page Intent Classification and Schema Selection Logic](#part-5-page-intent-classification-and-schema-selection-logic)
- [Part 6. Cross-Site Entity Graph and Ownership](#part-6-cross-site-entity-graph-and-ownership)
- [Part 7. Google Support Status Matrix](#part-7-google-support-status-matrix)
- [Part 8. Full Health and Life Sciences Type Tree](#part-8-full-health-and-life-sciences-type-tree)
- [Part 9. Category A: Foundation and Site-Wide Schemas](#part-9-category-a-foundation-and-site-wide-schemas)
- [Part 10. Category B: Medical Page-Level Schemas](#part-10-category-b-medical-page-level-schemas)
- [Part 11. Category C: Product Schemas](#part-11-category-c-product-schemas)
- [Part 12. Category D: Disease and Condition Schemas](#part-12-category-d-disease-and-condition-schemas)
- [Part 13. Category E: Therapy, Procedure and Diagnostic Test Schemas](#part-13-category-e-therapy-procedure-and-diagnostic-test-schemas)
- [Part 14. Category F: Clinical Evidence Schemas](#part-14-category-f-clinical-evidence-schemas)
- [Part 15. Category G: Provider, HCP and Expert Schemas](#part-15-category-g-provider-hcp-and-expert-schemas)
- [Part 16. Category H: Content Format Schemas](#part-16-category-h-content-format-schemas)
- [Part 17. Category I: Corporate, Pipeline, IR and Newsroom Schemas](#part-17-category-i-corporate-pipeline-ir-and-newsroom-schemas)
- [Part 18. Category J: Access, Coverage and Patient Support Schemas](#part-18-category-j-access-coverage-and-patient-support-schemas)
- [Part 19. Medical Enumeration Reference](#part-19-medical-enumeration-reference)
- [Part 20. Medical Identifier and Code System Reference](#part-20-medical-identifier-and-code-system-reference)
- [Part 21. Page Type to Schema Mapping Matrix](#part-21-page-type-to-schema-mapping-matrix)
- [Part 22. Web Structure and Information Architecture](#part-22-web-structure-and-information-architecture)
- [Part 23. Technical SEO Layer](#part-23-technical-seo-layer)
- [Part 24. Technical GEO Layer (AI Search)](#part-24-technical-geo-layer-ai-search)
- [Part 25. JSON-LD Template Library](#part-25-json-ld-template-library)
- [Part 26. Validation, QA and Governance](#part-26-validation-qa-and-governance)
- [Part 27. Anti-Patterns (Do Not Ship)](#part-27-anti-patterns-do-not-ship)
- [Part 28. Change Log and Sources](#part-28-change-log-and-sources)

---

## Part 0. How to Use This Library

### 0.1 Reading the entries

Every schema entry uses the same block:

| Field | Meaning |
|---|---|
| **Type** | Exact Schema.org type name (case-sensitive) |
| **Hierarchy** | Parent chain from `Thing` |
| **Use on** | Page types where this schema belongs |
| **Google rich result** | Whether Google renders a visual feature for it today |
| **Key properties** | Properties defined on the type, with expected value types |
| **Pharma notes** | Regulatory, compliance and GEO nuances |

### 0.2 Priority tiers

| Tier | Label | Meaning |
|---|---|---|
| P0 | **Mandatory** | Ship on every relevant page. Foundation of the entity graph. |
| P1 | **High value** | Strong entity and AI-retrieval value. Ship in phase 1. |
| P2 | **Contextual** | Ship where the page content supports it. |
| P3 | **Specialist** | Niche. Use only when content is genuinely about it. |

### 0.3 Verification status

| Marker | Meaning |
|---|---|
| **Verified** | Checked against the live Schema.org or Google documentation page during this build (December 2026) |
| **Vocabulary** | Standard Schema.org vocabulary. Confirm in validator.schema.org before deploy |

The following were directly verified in this build: `Drug` (full property list and dual hierarchy), `MedicalEntity` properties and subtype list, `MedicalTrial` / `MedicalStudy` properties, `MedicalTrialDesign` members, `MedicalStudyStatus` members, `MedicalSpecialty` members, `MedicalEnumeration` subtype list, `MedicalAudienceType` (`Clinician`), `MedicalWebPage` properties, `aspect` superseded by `mainContentOfPage`, `HealthAspectEnumeration` members, `Physician` v24 restructure (`IndividualPhysician`, `PhysiciansOffice`, `usNPI`), `possibleTreatment` ranges, Google deprecations (FAQ, HowTo, the 2025 phase-outs).

### 0.4 Workflow: how to use the library on a real site

| Step | Do this | Where |
|---|---|---|
| 1 | Classify the site, or each site section, into one archetype | Part 2 |
| 2 | Check how that site family differs from the others | Part 3 |
| 3 | Load the archetype's schema profile (allowed, forbidden, required, rules) | Part 4 |
| 4 | Classify each page's intent and pick the page node and `mainEntity` | Part 5 |
| 5 | Assign `@id` ownership for shared entities across domains | Part 6 |
| 6 | Build each entity from the type references | Parts 9 to 20 |
| 7 | Start from the closest template | Part 25 |
| 8 | Apply structure, technical SEO and GEO requirements | Parts 22 to 24 |
| 9 | Validate and route for approval | Parts 26 and 27 |

### 0.5 Hard rule

Schema describes what is **visible on the page**. Nothing goes in JSON-LD that is not in the approved, visible page content. This is both a Google structured data policy and an MLR requirement.

---

## Part 1. Core Principles and Pharma Guardrails

### 1.1 Graph architecture principles

| # | Principle | Implementation |
|---|---|---|
| 1 | One `@graph` per page | All nodes for the page in a single JSON-LD block with `"@graph": [ ... ]` |
| 2 | Stable `@id` for every entity | `https://www.brand.com/#organization`, `https://www.brand.com/#drug`, `https://www.brand.com/page/#webpage` |
| 3 | Define once, reference everywhere | Full `Organization` and `Drug` node on their home pages; other pages reference by `{"@id": "..."}` only |
| 4 | Page node is the hub | `WebPage`/`MedicalWebPage` uses `about`, `mainEntity`, `mentions` to point at entities |
| 5 | Disambiguate every entity | `sameAs` to Wikidata, DrugBank, regulator pages; `code` with `MedicalCode`; `identifier` with `PropertyValue` |
| 6 | Same facts everywhere | Schema values match the PI/SmPC, visible copy, Merchant/feeds, Wikidata and press releases exactly |
| 7 | Server-render JSON-LD | Put JSON-LD in the initial HTML response, not injected by client-side JavaScript or tag managers |
| 8 | Language and market scope | `inLanguage` on every page node; separate graphs per market; never mix US label facts into EU pages |
| 9 | Classify site, then page | Site archetype sets the allowed profile; page intent selects the schema inside it (Parts 2 to 5) |
| 10 | Page intent beats site category | A medical site homepage is `WebSite` + `Organization`; a congress page on a medical site is an `Event`. Medical types only where the page content is medical. |
| 11 | One engine, many profiles | Same vocabulary and generator for every site; profiles change ontology, entity mapping, selection and validation (Part 4) |
| 12 | Validity is not visibility | Passing validator.schema.org does not guarantee rich results or AI citations; profile rules and content quality decide usefulness |

### 1.2 Pharma regulatory guardrails for schema

| # | Guardrail | Why | Schema implication |
|---|---|---|---|
| R1 | **On-label only** | Off-label promotion is prohibited (US FDA, EU, most markets) | Never model an unapproved use as a treatment link from `MedicalCondition` to `Drug`. Pipeline uses go only in `MedicalTrial` nodes. |
| R2 | **Fair balance** | Benefit claims require balanced risk information | If you mark up efficacy or indication, also mark up `warning`, `contraindication`, `adverseOutcome` / `seriousAdverseOutcome` from the same approved content |
| R3 | **Boxed warning parity** | Boxed warnings must accompany promotional content | Put the boxed warning text in `Drug.warning` exactly as approved |
| R4 | **Branded vs unbranded separation** | US help-seeking (unbranded) content cannot be linked to a brand in a way that turns it into an ad | Unbranded disease pages: no `Drug` node, no `brand`, no `possibleTreatment` pointing to your product. Separate domain or clear structural separation. |
| R5 | **DTC rules by market** | Rx DTC advertising is prohibited in the EU and most markets outside the US and New Zealand | Non-US consumer pages: describe condition, not Rx product. Rx product schema only behind HCP gates or on regulator-compliant public information pages. |
| R6 | **No patient ratings on Rx** | Reviews and star ratings on Rx products create adverse event reporting obligations and promotional risk | Do not use `Review` or `AggregateRating` on `Drug` nodes |
| R7 | **No price claims without approval** | Price and savings claims are regulated and change often | `Offer` / `DrugCost` only when legal-approved and kept in sync |
| R8 | **Pregnancy categories** | US FDA letter categories (A, B, C, D, X) were replaced by the Pregnancy and Lactation Labeling Rule (PLLR) narrative format | Use `pregnancyWarning` and `breastfeedingWarning` text. Use `pregnancyCategory` only if the label being described still carries a letter category. |
| R9 | **Adverse event pathway** | Every product site must show how to report adverse events | `ContactPoint` with `contactType: "adverse event reporting"` on the `Organization` |
| R10 | **Review dates** | Medical content must show currency | `lastReviewed`, `reviewedBy`, `dateModified` that match visible dates and the approval/job code date |
| R11 | **Job/approval code** | Most markets require an approval code on materials | Optional: `identifier` on the `WebPage` with `PropertyValue` `propertyID: "approvalCode"` (internal convention, not a Google feature) |

---

## Part 2. Website Taxonomy: How Pharma and Medical Sites Are Categorized

### 2.1 Why classify the site before choosing schema

All pharma, medical and corporate sites use the same Schema.org vocabulary. What changes from one site class to the next:

| Layer | What changes by site class |
|---|---|
| Ontology | Which entities matter (company vs drug vs disease vs provider) |
| Entity mapping | Which entity is the page's `mainEntity` |
| Schema selection | Which types are allowed, required or forbidden |
| Relationship mapping | Which links between entities are permitted (e.g. condition to product) |
| Validation logic | Organizational accuracy vs label parity vs evidence traceability vs NAP consistency |
| Governance | Who approves (Corporate Comms, MLR, Medical Affairs, Clinical Ops, clinical committee) |

Two rules follow from this:

1. **Classify the site, then classify the page.** The site class sets the allowed schema profile. The page intent picks the schema inside that profile.
2. **Page intent beats site category.** A medical site homepage is still a homepage (`WebSite` + `Organization`), and a congress announcement on a medical site is still an `Event`. Medical schema is not automatically better for every page on a medical site.

"Medical website" also means three different things that need different strategies:

| What people call a "medical website" | Real owner | Strategy |
|---|---|---|
| Manufacturer medical information / medical affairs site | Pharma Medical Affairs | Non-promotional, evidence-centric, HCP audience |
| Hospital, clinic, physician or pharmacy site | Healthcare provider | Provider-centric, local, service and clinician entities |
| Health publisher or medical reference site | Publisher / NGO / government | Editorial, condition-centric, reviewer-centric |

This library treats them as separate site families (MED, PROV, ECO).

**Status note:** the taxonomy, profile codes and rule IDs in Parts 2 to 6 are a working framework built for this library (and for a schema orchestrator). They are not a Schema.org or regulatory standard. The schema types they reference are standard Schema.org.

### 2.2 Classification dimensions

Every site (or site section) is classified on eight dimensions. The combination resolves to one archetype.

| ID | Dimension | Values |
|---|---|---|
| D1 | Owner type | Manufacturer (pharma, biotech, medtech, consumer health), Healthcare provider, Publisher, NGO / society, Government, Payer |
| D2 | Owning function (manufacturers) | Corporate Communications, Investor Relations, HR, Commercial / Brand, Medical Affairs, R&D / Clinical Operations, Market Access, Consumer Health, Business Development |
| D3 | Primary audience | General public, Patient, Caregiver, HCP, Payer, Investor, Media, Job seeker, Researcher, Business partner |
| D4 | Communication status | Corporate, Promotional, Non-promotional medical (scientific exchange, reactive medical information), Disease awareness (unbranded), Transactional (e-commerce), Clinical care, Editorial |
| D5 | Product reference | None, Branded approved product, Unbranded (disease only), Investigational product, Consumer product |
| D6 | Jurisdiction | US, EU/EEA, UK, Japan, India, China, other. Drives DTC rules and label source (USPI, SmPC, local label). |
| D7 | Access model | Public, Soft-gated (HCP self-declaration), Hard-gated (authenticated HCP login), Private |
| D8 | Regulatory regime | Prescription drug advertising and promotional labeling rules (e.g. FDA OPDP in the US, Directive 2001/83/EC Title VIII in the EU), industry codes (PhRMA Code, EFPIA, ABPI, IFPMA), device regulation (FDA, EU MDR), clinical trial rules (IRB/EC approval of recruitment material), provider rules (e.g. HIPAA), consumer protection (e.g. FTC) |

### 2.3 Site families and archetypes

Seven families, 30 archetypes. The archetype code is the key the schema profile (Part 4) attaches to.

#### Family 1. Corporate (CORP)

| Code | Archetype | Typical URL pattern | Owner | Primary audience | Communication status |
|---|---|---|---|---|---|
| CORP-GLOBAL | Global corporate site | `company.com/` | Corporate Comms | Public, media, partners | Corporate |
| CORP-AFFILIATE | Country affiliate corporate site | `company.de/`, `company.com/de-de/` | Local Comms | Local public | Corporate |
| CORP-IR | Investor relations | `investors.company.com/` | IR | Investors, analysts | Corporate (disclosure) |
| CORP-NEWS | Newsroom / media center | `company.com/news/` | Corporate Comms | Media, public | Corporate (may mention products) |
| CORP-CAREERS | Careers | `careers.company.com/` | HR | Job seekers | Corporate |
| CORP-ESG | Responsibility, ESG, foundation | `company.com/responsibility/` | Comms / Foundation | Public, investors | Corporate |
| CORP-SCIENCE | R&D, pipeline, science | `company.com/science/`, `/pipeline/` | R&D / Comms | Public, investors, researchers | Corporate (investigational products) |
| CORP-B2B | Partnering, CDMO/CRO services, licensing | `company.com/partnering/` | Business Development | Business partners | Corporate (B2B) |

#### Family 2. Pharma Commercial / Brand (BRAND)

| Code | Archetype | Typical URL pattern | Owner | Primary audience | Communication status |
|---|---|---|---|---|---|
| BRAND-DTC | Branded Rx consumer site (US and NZ only for Rx DTC) | `brandname.com/` | Brand team | Patients, caregivers | Promotional |
| BRAND-HCP | Branded HCP site | `brandnamehcp.com/`, `brandname.com/hcp/` | Brand team | HCPs | Promotional |
| BRAND-ACCESS | Branded savings, access and hub site | `brandname.com/savings/` | Brand / Market Access | Patients, HCP offices | Promotional / transactional |
| BRAND-PUBLIC-INFO | Non-US public product information (regulator-compliant, non-promotional) | `company.de/medicines/brand/` | Local Regulatory / Medical | Patients (public) | Non-promotional product information |

#### Family 3. Medical / Scientific (MED)

| Code | Archetype | Typical URL pattern | Owner | Primary audience | Communication status |
|---|---|---|---|---|---|
| MED-INFO | Medical information portal (standard response documents, request forms) | `medinfo.company.com/` | Medical Information | HCPs (sometimes patients) | Non-promotional, reactive |
| MED-AFFAIRS | Scientific exchange / medical affairs portal (disease state, congress data) | `medical.company.com/` | Medical Affairs | HCPs, researchers | Non-promotional, scientific |
| MED-EDU | HCP education / CME hub | `company.com/medical-education/` | Medical Education | HCPs | Educational (independent if accredited) |
| MED-TRIALS | Clinical trial registry and recruitment | `trials.company.com/` | Clinical Operations | Patients, HCPs, sites | Recruitment (IRB/EC-approved) |
| MED-PUBS | Publications, data transparency, data sharing | `company.com/publications/` | Publications / Medical | Researchers, HCPs | Scientific |

#### Family 4. Patient / Unbranded (PAT)

| Code | Archetype | Typical URL pattern | Owner | Primary audience | Communication status |
|---|---|---|---|---|---|
| PAT-AWARE | Unbranded disease awareness | `learnabout[condition].com/` | Brand / Medical | Patients, public | Disease awareness |
| PAT-SUPPORT | Unbranded patient community and support | `[condition]community.com/` | Patient Advocacy team | Patients, caregivers | Disease awareness / community |
| PAT-TOOLS | Symptom checkers, risk tools, doctor discussion guides | `.../risk-check/` | Brand / Digital | Patients | Disease awareness |

#### Family 5. Consumer Health and MedTech (CONS)

| Code | Archetype | Typical URL pattern | Owner | Primary audience | Communication status |
|---|---|---|---|---|---|
| CONS-OTC | OTC / consumer health brand and e-commerce | `otcbrand.com/` | Consumer Health | Consumers | Promotional / transactional |
| CONS-SUPP | Dietary supplement brand | `supplementbrand.com/` | Consumer Health | Consumers | Promotional / transactional |
| CONS-DEVICE | Medical device and diagnostics product site | `devicebrand.com/` | MedTech commercial | Patients and/or HCPs | Promotional (device rules) |
| CONS-DIGITAL | Digital health app, companion app, digital therapeutic | `appbrand.com/` | Digital / MedTech | Patients, HCPs | Promotional / product |

#### Family 6. Healthcare Provider (PROV)

| Code | Archetype | Typical URL pattern | Owner | Primary audience | Communication status |
|---|---|---|---|---|---|
| PROV-SYSTEM | Hospital or health system | `hospital.org/` | Provider marketing + clinical | Patients, referrers | Clinical care |
| PROV-CLINIC | Clinic, physician practice, specialty center | `clinic.com/` | Practice | Local patients | Clinical care |
| PROV-PHARMACY | Pharmacy, specialty pharmacy, telehealth | `pharmacy.com/` | Pharmacy | Patients | Clinical care / transactional |
| PROV-LAB | Diagnostic laboratory | `lab.com/` | Lab | Patients, HCPs | Clinical care |

#### Family 7. Health Information Ecosystem (ECO)

| Code | Archetype | Typical URL pattern | Owner | Primary audience | Communication status |
|---|---|---|---|---|---|
| ECO-PUBLISHER | Health publisher, medical reference | `healthsite.com/` | Publisher | Public, patients | Editorial |
| ECO-NGO | Patient advocacy group, foundation, medical society | `[condition]foundation.org/` | NGO / society | Patients, HCPs | Editorial / advocacy |
| ECO-GOV | Public health and regulator sites (reference targets) | `.gov`, `europa.eu` | Government | Public | Official |
| ECO-PAYER | Payer, insurer, PBM | `insurer.com/` | Payer | Members, providers | Coverage |

ECO-GOV is included so you know how to reference these sites (`sameAs`, `recognizingAuthority`, `citation`). You will rarely build one.

### 2.4 Classification decision logic

```
Q1  Who owns the site (D1)?
    ├── Healthcare provider ............................ → PROV-* (by provider type)
    ├── Publisher / NGO / Government / Payer ........... → ECO-*
    └── Manufacturer ................................... → Q2

Q2  Is the product a consumer product (OTC, supplement, device, app)?
    ├── Yes ............................................ → CONS-*
    └── No (Rx / biologic / vaccine) ................... → Q3

Q3  What product reference does the content make (D5)?
    ├── Branded approved product
    │     ├── Promotional, US/NZ consumer .............. → BRAND-DTC
    │     ├── Promotional, HCP ......................... → BRAND-HCP
    │     ├── Savings / access / hub ................... → BRAND-ACCESS
    │     └── Non-US public, non-promotional ........... → BRAND-PUBLIC-INFO
    ├── Unbranded (disease only)
    │     ├── Patient / public audience ................ → PAT-AWARE / PAT-SUPPORT / PAT-TOOLS
    │     └── HCP / scientific audience ................ → MED-AFFAIRS
    ├── Investigational product
    │     ├── Recruitment / registry ................... → MED-TRIALS
    │     └── Pipeline / science overview .............. → CORP-SCIENCE
    └── None or portfolio-level
          ├── Medical Affairs owns it (D2) ............. → MED-INFO / MED-AFFAIRS / MED-EDU / MED-PUBS
          └── Corporate function owns it (D2) .......... → CORP-* (by function)
```

### 2.5 Classification unit and hybrid sites

| Rule | Detail |
|---|---|
| Classify by URL path prefix, not by domain | `brand.com/` = BRAND-DTC, `brand.com/hcp/` = BRAND-HCP, `brand.com/savings/` = BRAND-ACCESS |
| Most restrictive profile wins on conflict | If a page mixes promotional and unbranded content, apply the promotional profile and fix the page |
| Gated sections inherit D7 | Hard-gated sections get `noindex` and real authentication; schema still describes the content for internal search but is not exposed to public crawlers |
| Jurisdiction splits the archetype | The same brand has BRAND-DTC (US) and BRAND-PUBLIC-INFO (DE) archetypes with different profiles |
| One archetype per page | A page must resolve to exactly one archetype before schema is generated |

---

## Part 3. Site Family Comparison

### 3.1 Master comparison matrix

| Dimension | Corporate (CORP) | Pharma Brand (BRAND) | Medical / Scientific (MED) | Patient / Unbranded (PAT) | Consumer Health and MedTech (CONS) | Healthcare Provider (PROV) | Health Info Ecosystem (ECO) |
|---|---|---|---|---|---|---|---|
| Primary purpose | Company identity, capabilities, credibility | Promote an approved product within label | Scientific and clinical information, non-promotional | Disease understanding, help-seeking | Sell and support consumer products | Deliver and book care | Inform the public, advocate |
| Primary entities | Company, affiliates, leaders, locations, pipeline | Drug, brand, indication, safety, condition | Condition, drug (scientific), trials, publications, guidelines | Condition, symptoms, risks, tests | Product, offer, device, app | Hospital, clinic, clinician, services, locations | Condition, drug (neutral), reviewer, publisher |
| Anchor schema | `Corporation` + `MedicalOrganization` | `Drug` | `MedicalCondition`, `MedicalTrial`, `MedicalScholarlyArticle` | `MedicalCondition` | `Drug` (OTC), `DietarySupplement`, `MedicalDevice`, `Product` | `Hospital`, `MedicalClinic`, `IndividualPhysician` | `MedicalCondition`, `Organization` (publisher / `NGO`) |
| Default page node | `WebPage`, `AboutPage`, `CollectionPage` | `MedicalWebPage` | `MedicalWebPage` (Clinician / MedicalResearcher) | `MedicalWebPage` + `HealthTopicContent` | `ItemPage` / `WebPage` (`MedicalWebPage` for device clinical pages) | `MedicalWebPage` (services, conditions), `WebPage` (locations) | `MedicalWebPage`, `Article` |
| Content schema | `NewsArticle`, `Event`, `JobPosting`, `Report`, `Person` | `FAQPage`, `VideoObject`, `HowTo`, `DigitalDocument` (PI), `Service` | `MedicalScholarlyArticle`, `ScholarlyArticle`, `MedicalGuideline`, `Dataset`, `Course`, `Event` | `FAQPage`, `VideoObject`, `DigitalDocument`, `WebApplication` | `Offer`, `Review`, `HowTo`, `SoftwareApplication` | `Event`, `JobPosting`, `ProfilePage`, `Review` (local) | `Article`, `FAQPage`, `Event`, `DonateAction` |
| Core relationship chain | Company → affiliates → leaders → locations → brands | Condition → therapy → drug → safety → PI | Condition → drug → trial → publication → guideline | Condition → symptoms → risks → tests → general treatment classes | Product → offer → brand → reviews | Organization → departments → clinicians → services → locations | Publisher → page → condition → reviewer |
| Trust metadata | Logo, legal name, identifiers (LEI, ticker), contacts, `publishingPrinciples` | `lastReviewed`, `reviewedBy`, PI link, ISI, approval code, AE contact | Reviewer credentials, citations (DOI, PMID), trial IDs, dates | Reviewer credentials, review dates, sponsor disclosure | GTIN, UDI, clearance numbers, Drug Facts | NPI, licensure, affiliations, NAP, hours | Editorial policy, medical board, funding disclosure |
| Identifiers that matter most | LEI, ticker, Wikidata, SEC | RxCUI, NDC, ATC, FDA application no., EMA product no. | NCT, EU CT, DOI, PMID, ICD, SNOMED, MeSH | ICD, SNOMED, MeSH, MedlinePlus | GTIN, UDI-DI, 510(k)/PMA, CE | NPI, address, `geo`, health plan network | MeSH, ICD, ORCID (reviewers) |
| GEO objective | AI understands who the company is and what it does | AI states the approved indication and safety correctly and attributes it to the brand | AI interprets medical entities, evidence and their relationships accurately | AI explains the condition and prompts care-seeking | AI recommends and describes the product accurately | AI recommends the provider for the right condition and location | AI cites the source as authoritative |
| Main AI question answered | "Who is [company]?" | "What is [brand] for, and what are the risks?" | "What does the evidence show?" | "Do I have [condition], and what should I do?" | "Which product should I buy?" | "Where should I get treated?" | "What is [condition]?" |
| Validation focus | Entity consistency, organizational accuracy | Label parity, fair balance, on-label only | Claim and evidence traceability, non-promotional tone | No product linkage, reviewer and dates | Offer sync, permitted claims | NAP consistency, clinician data accuracy | Editorial accuracy, disclosures |
| Approver | Corporate Comms + Legal | MLR | Medical Affairs / Medical Information (scientific review) | MLR (disease awareness review) | Consumer regulatory / device regulatory | Clinical content committee + marketing | Editorial / medical board |
| Highest risk | Entity confusion between parent, affiliates and brands | Off-label promotion, missing fair balance | Promotional drift into scientific content, public exposure of off-label responses | Implied product promotion | Unpermitted health claims | Inaccurate clinician or location data | Undisclosed industry funding |
| Most relevant Google features | Organization, site name, Article, Event, Job posting | Article, Video, Breadcrumb | Article, Event, Profile page, Dataset Search | Article, Video, Breadcrumb | Product, merchant listing, Review snippet, Video | Local business, Profile page, Event | Article, Profile page, Event |

### 3.2 The three that get confused: Corporate vs Pharma Brand vs Medical

Illustrated with the fictional company Exampla Therapeutics and its product Examplimab.

| | Corporate | Pharma Brand | Medical |
|---|---|---|---|
| Example page | `exampla.com/about/` | `examplimab.com/` | `medinfo.exampla.com/examplimab/storage/` |
| Archetype | CORP-GLOBAL | BRAND-DTC | MED-INFO |
| Page node | `AboutPage` | `MedicalWebPage` (`medicalAudience`: `Patient`) | `MedicalWebPage` (`medicalAudience`: `Clinician`) |
| `mainEntity` | `Corporation` + `MedicalOrganization` | `Drug` | `DigitalDocument` (standard response document) |
| Supporting nodes | `WebSite`, `Person` (leaders), `Place`, `ContactPoint`, `subOrganization` | `MedicalTherapy` wrapper, `MedicalCondition`, `DigitalDocument` (PI), `Brand`, `FAQPage` | `Drug` (stub reference), `MedicalScholarlyArticle` (citations), `ContactPoint` (medical information) |
| What the graph says | Exampla is a pharmaceutical company with these leaders, locations, affiliates and brands | Examplimab is approved for this indication, with these risks, made by Exampla | This is Exampla's non-promotional, referenced answer to an HCP question about Examplimab |
| Entity focus | Organizational entity recognition | Product entity recognition with fair balance | Medical entity recognition and evidence relationships |
| Must never include | Product efficacy claims without ISI | Off-label uses, reviews, unbranded-site links | Promotional properties, off-label claims exposed to public crawlers |
| Approver | Corporate Comms + Legal | MLR | Medical Information + medical review |

### 3.3 Relationship chains by family (graph patterns)

| Family | Graph pattern (property names) |
|---|---|
| CORP | `Corporation` →`subOrganization`→ affiliate `MedicalOrganization` →`parentOrganization`→ back; `Corporation` →`employee`/`founder`→ `Person` (`jobTitle`); →`brand`→ `Brand`; →`address`/`location`→ `Place`; →`contactPoint`→ `ContactPoint`; →`publishingPrinciples`→ policy page |
| BRAND | `Drug` →`brand`→ `Brand`; `Drug` →`manufacturer`→ `Organization`; `MedicalTherapy` →`drug`→ `Drug`; `MedicalTherapy` →`indication`/`contraindication`/`adverseOutcome`/`seriousAdverseOutcome`; `MedicalCondition` →`possibleTreatment`→ `MedicalTherapy`; `Drug` →`subjectOf`→ `DigitalDocument` (PI); `Service` (PSP) →`isRelatedTo`→ `Drug` |
| MED | `MedicalCondition` →`drug`→ `Drug`; `Drug` →`study`→ `MedicalTrial` →`healthCondition`→ `MedicalCondition`; `MedicalScholarlyArticle` →`about`→ `MedicalTrial`/`Drug`; `MedicalGuideline` →`guidelineSubject`→ `Drug`/`MedicalCondition`; `MedicalWebPage` →`citation`→ `ScholarlyArticle`; `reviewedBy` → `Person` →`hasCredential` |
| PAT | `MedicalCondition` →`signOrSymptom`→ `MedicalSymptom`/`MedicalSign`; →`riskFactor`→ `MedicalRiskFactor`; →`typicalTest`→ `MedicalTest`; →`possibleTreatment`→ `DrugClass`/`LifestyleModification` only |
| CONS | `Drug` (OTC) / `DietarySupplement` / `MedicalDevice` + `Product` →`offers`→ `Offer`; →`brand`→ `Brand`; →`review`/`aggregateRating` (where permitted); `HowTo` →`about`→ product |
| PROV | `Hospital` →`department`→ `MedicalClinic`; →`employee`→ `IndividualPhysician` (`medicalSpecialty`, `usNPI`, `hospitalAffiliation`, `practicesAt`); →`availableService`→ `MedicalProcedure`/`MedicalTest`/`MedicalTherapy`; →`address`/`geo`/`openingHoursSpecification`; `isAcceptingNewPatients` |
| ECO | Publisher `Organization` →`publishingPrinciples`/`ethicsPolicy`/`correctionsPolicy`; `MedicalWebPage` →`about`→ `MedicalCondition`; →`reviewedBy`→ `Person`; `NGO` →`funder`/`sponsor` (disclosed); `NGO` →`potentialAction`→ `DonateAction` |

---

## Part 4. Schema Profiles by Site Archetype

### 4.1 One engine, many profiles

Build one shared schema engine with a profile per archetype, not separate products per site type. A profile is a rule set the engine applies after classification.

| Profile component | Meaning |
|---|---|
| Profile ID | Archetype code (Part 2.3) |
| Inherits | Base profile(s) it extends |
| Default page node | Page type used when intent does not demand another |
| Anchor entity | The entity type the site is about |
| Allowed types | Types the generator may emit |
| Conditional types | Types allowed only when a rule passes |
| Forbidden types / properties | Never emitted, even if content suggests them |
| Required properties | Validation fails without them |
| Validation rules | Rule IDs from 4.4 |
| Governance route | Approval workflow |

### 4.2 Base profiles

| Base profile | Applies to | Required nodes | Required properties |
|---|---|---|---|
| BASE-ALL | Every archetype | `WebSite`, `Organization` (reference), page node, `BreadcrumbList` (below home) | `@id` on all nodes, `inLanguage`, `url`, `name`, `publisher` |
| BASE-MANUFACTURER | All CORP, BRAND, MED, PAT, CONS | BASE-ALL | `Organization.contactPoint` with `medical information` and `adverse event reporting` where products are mentioned |
| BASE-HEALTH | Any page with medical content | `MedicalWebPage` page node | `lastReviewed`, `reviewedBy`, `dateModified`, `medicalAudience` |
| BASE-LOCAL | PROV, any physical location | `LocalBusiness` subtype | `address`, `telephone`, `geo`, `openingHoursSpecification` |
| BASE-COMMERCE | CONS, PROV-PHARMACY | `Product` + `Offer` | `price`, `priceCurrency`, `availability`, identifiers (GTIN) |

### 4.3 Profile matrix

| Profile | Inherits | Default page node | Anchor entity | Allowed core types | Forbidden | Must-have properties | Approver |
|---|---|---|---|---|---|---|---|
| CORP-GLOBAL | ALL, MANUFACTURER | `WebPage` / `AboutPage` | `Corporation` + `MedicalOrganization` | Organization family, `Person`, `Place`, `NewsArticle`, `Event`, `ItemList`, `CollectionPage`, `Brand`, `Drug` (stub) | `MedicalTherapy` with `indication` unless the page carries full fair balance; `Review`/`AggregateRating` on `Drug` | `legalName`, `logo`, `sameAs`, `contactPoint`, `publishingPrinciples` | Corporate Comms + Legal (+ MLR for product mentions) |
| CORP-AFFILIATE | ALL, MANUFACTURER | `WebPage` | Local legal entity `MedicalOrganization` | As CORP-GLOBAL | Other markets' label facts | `parentOrganization`, `areaServed`, `inLanguage`, local `address` | Local Comms + Local Compliance |
| CORP-IR | ALL | `WebPage` | `Corporation` | `Event` (earnings, AGM), `Report`, `NewsArticle`, `Person` | Product claims beyond public disclosures | `tickerSymbol`, `leiCode` | IR + Legal |
| CORP-NEWS | ALL, MANUFACTURER | `WebPage` | `NewsArticle` | `NewsArticle`, `Drug`/`MedicalTrial` stubs, `Person`, `ImageObject`, `VideoObject` | Product nodes with promotional properties | `headline`, `datePublished`, `author`, `publisher`, `image` | Corporate Comms + Legal + Medical |
| CORP-CAREERS | ALL | `WebPage` | `JobPosting` | `JobPosting`, `Organization`, `Place`, `Event` (career fairs) | All `MedicalEntity` types | `hiringOrganization`, `datePosted`, `validThrough`, `jobLocation` | HR |
| CORP-ESG | ALL | `WebPage` / `CollectionPage` | `Organization` | `Report`, `Event`, `NGO`, `Article`, `Dataset` | Product promotion | `publisher`, `datePublished` | Corporate Comms |
| CORP-SCIENCE | ALL, MANUFACTURER | `CollectionPage` | `MedicalTrial` / investigational `Drug` | `ItemList`, `MedicalTrial`, `Drug` (investigational), `Person` (scientists), `ScholarlyArticle`, `ResearchOrganization` | `prescriptionStatus`, approved `legalStatus` or `possibleTreatment` on investigational drugs | Investigational statement in `description`, trial `identifier` | R&D + Legal + Medical |
| CORP-B2B | ALL | `WebPage` | `Service` | `Service`, `Organization`, `ContactPoint`, `Event` | Patient-facing medical types | `provider`, `serviceType` | Business Development + Legal |
| BRAND-DTC | ALL, MANUFACTURER, HEALTH | `MedicalWebPage` (`Patient`) | `Drug` | `Drug`, `MedicalTherapy` wrapper, `MedicalCondition`, `Brand`, `DigitalDocument`, `FAQPage`, `VideoObject`, `HowTo`, `Service` | `Review`, `AggregateRating`, off-label links, `MayTreatHealthAspect`, `Clinician` audience | `warning`, `prescribingInfo`, `prescriptionStatus`, `legalStatus`, therapy wrapper risk nodes | MLR |
| BRAND-HCP | ALL, MANUFACTURER, HEALTH | `MedicalWebPage` (`Clinician`) | `Drug` | BRAND-DTC types + `DoseSchedule`, `DrugStrength`, `MedicalTrial`, `MedicalScholarlyArticle`, `Table`, `Event` | Same as BRAND-DTC | As BRAND-DTC + `clinicalPharmacology` where shown | MLR |
| BRAND-ACCESS | ALL, MANUFACTURER | `WebPage` | `Service` / `Offer` | `Service`, `Offer`, `ContactPoint`, `Drug` (reference), `HealthInsurancePlan` (rare) | Prices not approved and synced | `termsOfService`, eligibility text, `provider` | MLR + Market Access + Legal |
| BRAND-PUBLIC-INFO | ALL, MANUFACTURER, HEALTH | `MedicalWebPage` | `Drug` | `Drug` (regulator-approved PIL/SmPC facts only), `DigitalDocument` | Promotional formats (claim videos, efficacy FAQs), `possibleTreatment` from condition pages, `Offer` | `prescribingInfo` (SmPC), `legalStatus` with `applicableLocation`, `recognizingAuthority` | Local Regulatory + Medical |
| MED-INFO | ALL, MANUFACTURER, HEALTH | `MedicalWebPage` (`Clinician`) | `DigitalDocument` (SRD) | `DigitalDocument`, `ContactPage`, `ContactPoint`, `MedicalScholarlyArticle` (citations), `Drug` (stub), `FAQPage` | Promotional properties; off-label content in public, indexable schema | `citation`, `lastReviewed`, `reviewedBy`, `audience` | Medical Information + medical review |
| MED-AFFAIRS | ALL, MANUFACTURER, HEALTH | `MedicalWebPage` (`Clinician` / `MedicalResearcher`) | `MedicalCondition` | `MedicalCondition` (full scientific properties), `MedicalScholarlyArticle`, `MedicalGuideline`, `Event` (congress), `Dataset`, `VideoObject` | Brand linking, promotional `Drug` properties, `Offer` | `citation`, reviewer credentials | Medical Affairs (scientific review, not commercial) |
| MED-EDU | ALL, HEALTH | `WebPage` | `Course` / `Event` | `Course`, `CourseInstance`, `Event`, `VideoObject`, `Person` (faculty) | `educationalCredentialAwarded` without accreditation; promotional `Drug` nodes in accredited content | `provider` (accredited provider), `audience` (`Clinician`) | Medical Education + accredited provider |
| MED-TRIALS | ALL, MANUFACTURER, HEALTH | `MedicalWebPage` | `MedicalTrial` | `MedicalTrial`, `Drug` (investigational), `MedicalCondition`, `AdministrativeArea`, `Place`, `FAQPage`, `ContactPoint` | Efficacy or safety claims for investigational products | `identifier` (NCT / EU CT), `status` synced with registry, `sponsor` | Clinical Operations + Legal (IRB/EC-approved materials) |
| MED-PUBS | ALL, HEALTH | `CollectionPage` | `MedicalScholarlyArticle` | `MedicalScholarlyArticle`, `ScholarlyArticle`, `Dataset`, `Person`, `ItemList` | Promotional framing | `identifier` (DOI / PMID), `author`, `datePublished` | Publications / Medical |
| PAT-AWARE | ALL, MANUFACTURER, HEALTH | `MedicalWebPage` + `HealthTopicContent` | `MedicalCondition` | `MedicalCondition`, symptoms, risks, tests, `DrugClass`, `LifestyleModification`, `FAQPage`, `VideoObject`, `DigitalDocument` | `Drug`, `Brand`, product `possibleTreatment`, brand `sameAs` | `lastReviewed`, `reviewedBy`, `publisher` | MLR (disease awareness) |
| PAT-SUPPORT | ALL, MANUFACTURER | `WebPage` | `MedicalCondition` | `DiscussionForumPosting`, `Event`, `Article`, `MedicalCondition` | Promotional `Drug` nodes | Moderation and AE-monitoring process documented (not schema) | MLR + Pharmacovigilance |
| PAT-TOOLS | ALL, MANUFACTURER, HEALTH | `WebPage` | `MedicalRiskCalculator` | `WebApplication`, `MedicalRiskCalculator`, `MedicalRiskScore`, `DigitalDocument` | Diagnostic claims beyond tool validation | `estimatesRiskOf`, disclaimers visible | MLR |
| CONS-OTC | ALL, MANUFACTURER, COMMERCE | `ItemPage` | `Drug` (`OTC`) + `Product` | `Drug`, `Product`, `Offer`, `Brand`, `Review`, `AggregateRating`, `HowTo`, `VideoObject` | Claims beyond the monograph / approved Drug Facts | `prescriptionStatus` `OTC`, `activeIngredient`, `warning`, `gtin` | Consumer Regulatory + Legal |
| CONS-SUPP | ALL, MANUFACTURER, COMMERCE | `ItemPage` | `DietarySupplement` + `Product` | `DietarySupplement`, `Product`, `Offer`, `Review`, `AggregateRating` | Disease treatment claims (`possibleTreatment`) where not permitted | `activeIngredient`, `recommendedIntake`, `safetyConsideration` | Regulatory + Legal |
| CONS-DEVICE | ALL, MANUFACTURER, HEALTH | `MedicalWebPage` / `ItemPage` | `MedicalDevice` (+ `Product`) | `MedicalDevice`, `Product`, `HowTo`, `DigitalDocument` (IFU), `VideoObject`, `Offer` (consumer devices) | Claims beyond cleared / CE intended use | `identifier` (UDI-DI, clearance number), `legalStatus`, `indication`, `contraindication` | Device Regulatory |
| CONS-DIGITAL | ALL, MANUFACTURER | `WebPage` | `SoftwareApplication` / `MobileApplication` | `SoftwareApplication`, `MobileApplication`, `MedicalDevice` (if SaMD), `HowTo`, `FAQPage` | Medical claims for non-cleared software | `applicationCategory` (`HealthApplication` / `MedicalApplication`), `operatingSystem` | Regulatory + Privacy |
| PROV-SYSTEM | ALL, LOCAL, HEALTH | `MedicalWebPage` / `WebPage` | `Hospital` | `Hospital`, `MedicalClinic` (departments), `IndividualPhysician`, `MedicalProcedure`, `MedicalTest`, `MedicalTherapy`, `MedicalCondition`, `Event`, `JobPosting`, `ProfilePage` | Branded drug promotion | NAP, `geo`, `openingHoursSpecification`, `medicalSpecialty`, `availableService` | Clinical content committee + Marketing |
| PROV-CLINIC | ALL, LOCAL, HEALTH | `WebPage` | `MedicalClinic` / `PhysiciansOffice` | `MedicalClinic`, `PhysiciansOffice`, `IndividualPhysician`, `MedicalProcedure`, `Review` | Self-serving review markup expecting stars (Google does not show self-serving review snippets for LocalBusiness/Organization) | NAP, hours, `medicalSpecialty`, `isAcceptingNewPatients` | Practice lead |
| PROV-PHARMACY | ALL, LOCAL, COMMERCE | `WebPage` | `Pharmacy` | `Pharmacy`, `Service` (telehealth), `Offer` (OTC), `Drug` (neutral reference) | Rx drug promotion | NAP, licensure shown visibly | Pharmacy compliance |
| PROV-LAB | ALL, LOCAL, HEALTH | `WebPage` | `DiagnosticLab` | `DiagnosticLab`, `MedicalTest`, `PathologyTest`, `BloodTest`, `Offer` | Diagnostic claims beyond validated test | `availableTest`, test `code` (LOINC) | Lab director + Compliance |
| ECO-PUBLISHER | ALL, HEALTH | `MedicalWebPage` / `Article` | `MedicalCondition` | `MedicalCondition`, `Drug` (neutral reference), `Article`, `Person`, `FAQPage`, `VideoObject` | Undisclosed sponsored content | `publishingPrinciples`, `ethicsPolicy`, reviewer credentials | Editorial / medical board |
| ECO-NGO | ALL | `WebPage` | `NGO` | `NGO`, `Event`, `Article`, `MedicalCondition`, `DonateAction` | Undisclosed industry funding | `funder`/`sponsor` disclosure where funded | NGO board |
| ECO-GOV | Reference only | n/a | `GovernmentOrganization` | Reference via `sameAs`, `recognizingAuthority`, `citation` | n/a | n/a | n/a |
| ECO-PAYER | ALL | `WebPage` | `HealthInsurancePlan` | `HealthInsurancePlan`, `HealthPlanFormulary`, `HealthPlanNetwork`, `HealthPlanCostSharingSpecification` | Drug promotion | `healthPlanId` | Payer compliance |

### 4.4 Rule library

| Rule ID | Check | Applies to | Severity |
|---|---|---|---|
| RULE-VISIBLE-PARITY | Every schema value is present in visible page content | All | Block |
| RULE-LABEL-PARITY | Indication, warnings, dosing match the current label for the page's jurisdiction | BRAND-*, CORP pages with products | Block |
| RULE-ONLABEL | No `possibleTreatment`, `indication` or `drug` link from a condition to a product outside its approved indication | All manufacturer archetypes | Block |
| RULE-FAIR-BALANCE | Any node carrying benefit (`indication`, efficacy) has risk nodes (`warning`, `contraindication`, `seriousAdverseOutcome`) on the same page | BRAND-*, CORP-NEWS | Block |
| RULE-NO-PRODUCT | No `Drug`, `Brand` or product `@id` on the page | PAT-*, MED-AFFAIRS (unless scientific and non-promotional), MED-EDU (accredited) | Block |
| RULE-NO-RATING-RX | No `Review` / `AggregateRating` attached to a prescription `Drug` | All | Block |
| RULE-INVESTIGATIONAL | Investigational drugs have no `prescriptionStatus`, approved `legalStatus` or `possibleTreatment`; description states investigational status | CORP-SCIENCE, MED-TRIALS, CORP-NEWS | Block |
| RULE-MARKET-SCOPE | `inLanguage`, `areaServed` and label facts match the page jurisdiction | All | Block |
| RULE-REVIEW-DATE | `lastReviewed` present and no older than the review cycle (e.g. 12 months) | BASE-HEALTH | Warn |
| RULE-AE-CONTACT | Adverse event `ContactPoint` present on the organization | BASE-MANUFACTURER with products | Block |
| RULE-GATED-NOINDEX | Hard-gated pages are `noindex` and not in public sitemaps | Any D7 = hard-gated | Block |
| RULE-OFFLABEL-SRD | Standard responses with off-label content are gated and `noindex`; no off-label relationships in schema | MED-INFO | Block |
| RULE-TRIAL-SYNC | `status` and `identifier` match the registry record | MED-TRIALS, CORP-SCIENCE | Warn (Block if older than 30 days) |
| RULE-PRICE-SYNC | `Offer.price` and availability match the live price | CONS-*, BRAND-ACCESS, PROV-PHARMACY | Block |
| RULE-NAP | Name, address, phone match Google Business Profile and directories | BASE-LOCAL | Warn |
| RULE-CLINICIAN-DATA | Physician `usNPI`, specialty and affiliation match the source system | PROV-*, BRAND-HCP locators | Warn |
| RULE-ID-OWNERSHIP | Entities use the `@id` owned by the owning domain (Part 6) | All | Warn |
| RULE-DISCLOSURE | Sponsored, funded or compensated content discloses it visibly and in `sponsor`/`funder` | ECO-*, PAT-SUPPORT, patient stories | Block |
| RULE-SUPERSEDED | No superseded terms (`aspect`, `Physician` for individuals) | All | Warn |
| RULE-INTENT-FIT | Page node matches page intent (Part 5), not just site family | All | Warn |

### 4.5 Profile configuration example (for a schema orchestrator)

```yaml
profiles:
  BASE-ALL:
    required_nodes: [WebSite, OrganizationRef, PageNode]
    required_nodes_below_home: [BreadcrumbList]
    required_properties:
      "*": ["@id"]
      PageNode: [url, name, inLanguage, publisher, isPartOf]
    rules: [RULE-VISIBLE-PARITY, RULE-MARKET-SCOPE, RULE-ID-OWNERSHIP, RULE-SUPERSEDED, RULE-INTENT-FIT]

  BASE-HEALTH:
    inherits: [BASE-ALL]
    page_node_default: MedicalWebPage
    required_properties:
      MedicalWebPage: [lastReviewed, reviewedBy, dateModified, medicalAudience]
    rules: [RULE-REVIEW-DATE]

  CORP-GLOBAL:
    inherits: [BASE-ALL, BASE-MANUFACTURER]
    anchor_entity: [Corporation, MedicalOrganization]
    page_node_default: WebPage
    allowed_types: [Corporation, MedicalOrganization, Organization, Person, Place, PostalAddress,
                    ContactPoint, NewsArticle, Event, ItemList, CollectionPage, AboutPage, Brand, Drug]
    conditional_types:
      Drug: { mode: stub, allowed_properties: [name, nonProprietaryName, manufacturer, prescribingInfo, legalStatus, sameAs] }
      MedicalTherapy: { requires_rule: RULE-FAIR-BALANCE }
    forbidden:
      - { type: Drug, property: review }
      - { type: Drug, property: aggregateRating }
    required_properties:
      Corporation: [legalName, logo, sameAs, contactPoint, publishingPrinciples]
    governance: [corporate-comms, legal, mlr-if-product-mentioned]

  BRAND-DTC:
    inherits: [BASE-ALL, BASE-MANUFACTURER, BASE-HEALTH]
    jurisdictions_allowed: [US, NZ]
    anchor_entity: [Drug]
    page_node_default: MedicalWebPage
    medical_audience: Patient
    allowed_types: [Drug, MedicalTherapy, ApprovedIndication, MedicalContraindication, MedicalCondition,
                    Brand, DrugClass, DrugStrength, DoseSchedule, DigitalDocument, FAQPage, VideoObject,
                    HowTo, Service, ContactPoint]
    forbidden:
      - { type: Review }
      - { type: AggregateRating }
      - { value: "https://schema.org/MayTreatHealthAspect" }
      - { value: "https://schema.org/Clinician", property: medicalAudience }
    required_properties:
      Drug: [name, nonProprietaryName, prescriptionStatus, legalStatus, prescribingInfo, manufacturer]
      MedicalTherapy: [drug, indication, contraindication, seriousAdverseOutcome]
    rules: [RULE-LABEL-PARITY, RULE-ONLABEL, RULE-FAIR-BALANCE, RULE-NO-RATING-RX, RULE-AE-CONTACT]
    governance: [mlr]

  MED-INFO:
    inherits: [BASE-ALL, BASE-MANUFACTURER, BASE-HEALTH]
    anchor_entity: [DigitalDocument]
    page_node_default: MedicalWebPage
    medical_audience: Clinician
    allowed_types: [DigitalDocument, ContactPage, ContactPoint, MedicalScholarlyArticle, Drug, FAQPage]
    conditional_types:
      Drug: { mode: stub, allowed_properties: [name, nonProprietaryName, manufacturer, prescribingInfo, sameAs] }
    forbidden:
      - { type: MedicalTherapy, property: indication }
      - { type: MedicalCondition, property: possibleTreatment }
      - { type: Offer }
    required_properties:
      DigitalDocument: [name, about, citation, dateModified]
    rules: [RULE-OFFLABEL-SRD, RULE-GATED-NOINDEX, RULE-ONLABEL]
    governance: [medical-information, medical-review]

  PAT-AWARE:
    inherits: [BASE-ALL, BASE-MANUFACTURER, BASE-HEALTH]
    anchor_entity: [MedicalCondition]
    page_node_default: [MedicalWebPage, HealthTopicContent]
    medical_audience: Patient
    forbidden:
      - { type: Drug }
      - { type: Brand }
      - { type: MedicalTherapy, property: drug }
    rules: [RULE-NO-PRODUCT]
    governance: [mlr-disease-awareness]

  PROV-SYSTEM:
    inherits: [BASE-ALL, BASE-LOCAL, BASE-HEALTH]
    anchor_entity: [Hospital]
    allowed_types: [Hospital, MedicalClinic, IndividualPhysician, MedicalProcedure, MedicalTest,
                    MedicalTherapy, MedicalCondition, Event, JobPosting, ProfilePage]
    required_properties:
      Hospital: [address, telephone, geo, openingHoursSpecification, medicalSpecialty]
    rules: [RULE-NAP, RULE-CLINICIAN-DATA]
    governance: [clinical-content-committee, marketing]
```

---

## Part 5. Page Intent Classification and Schema Selection Logic

### 5.1 Selection pipeline

| Step | Stage | Input | Output |
|---|---|---|---|
| 1 | Site classification | Domain, path prefix, owner, audience, jurisdiction | Archetype code (Part 2) |
| 2 | Profile load | Archetype code | Allowed / forbidden / required rules (Part 4) |
| 3 | Page intent classification | URL, H1/H2s, content blocks, template ID | Intent code (5.2) |
| 4 | Entity extraction | Visible, approved content only | Entities with source spans (drug, condition, trial, person, place) |
| 5 | Schema selection | Intent + profile + entities | Page node, `mainEntity`, supporting nodes |
| 6 | Relationship mapping | Entities + profile permissions | Edges (`about`, `possibleTreatment`, `study`, `reviewedBy`) |
| 7 | Identifier enrichment | Entity master data | `@id`, `sameAs`, `code`, `identifier` (Part 20) |
| 8 | Validation | Generated JSON-LD | Syntax, vocabulary, profile rules, parity checks |
| 9 | Governance routing | Validated graph + diff | MLR / Medical / Comms approval ticket |
| 10 | Publish and monitor | Approved graph | Server-rendered JSON-LD, change log, monitoring |

### 5.2 Page intent taxonomy

| Intent code | Intent | Signals | Default page node | Default `mainEntity` |
|---|---|---|---|---|
| I-HOME-ORG | Organization homepage | Root URL, corporate nav | `WebPage` | `Organization` |
| I-HOME-PRODUCT | Product site homepage | Root of brand domain, ISI | `MedicalWebPage` | `Drug` / `MedicalDevice` |
| I-HOME-CONDITION | Single-condition site homepage | Root of unbranded domain | `MedicalWebPage` | `MedicalCondition` |
| I-HOME-PORTAL | Portal homepage (medinfo, trials, HCP hub) | Root with search / directory | `WebPage` | `WebSite` / `Organization` |
| I-ABOUT | About the organization | `/about/` | `AboutPage` | `Organization` |
| I-LEADERSHIP | Leadership / board | `/leadership/` | `AboutPage` / `CollectionPage` | `ItemList` of `Person` |
| I-LOCATION | Office, site or facility | `/locations/` | `WebPage` | `Place` / `LocalBusiness` subtype |
| I-NEWS | News or press release | `/news/`, dateline | `WebPage` | `NewsArticle` |
| I-EVENT | Event, webinar, congress | Date, registration | `WebPage` | `Event` |
| I-JOB | Job listing | `/careers/`, apply button | `WebPage` | `JobPosting` |
| I-REPORT | Annual, ESG, transparency report | PDF report, year | `WebPage` | `Report` |
| I-HUB | Category or therapeutic area hub | Lists child pages | `CollectionPage` | `ItemList` |
| I-DISEASE | Condition overview | "What is [condition]" | `MedicalWebPage` | `MedicalCondition` |
| I-SYMPTOM | Symptoms | "Symptoms of" | `MedicalWebPage` | `MedicalCondition` |
| I-DIAGNOSIS | Diagnosis, screening, testing | "Diagnosis", "test" | `MedicalWebPage` | `MedicalCondition` / `MedicalTest` |
| I-TREATMENT-OPTIONS | Treatment landscape | "Treatment options" | `MedicalWebPage` | `MedicalCondition` |
| I-DRUG | Product overview | Brand / generic name in H1 | `MedicalWebPage` | `Drug` |
| I-MOA | Mechanism of action | "How it works" | `MedicalWebPage` | `Drug` |
| I-EFFICACY | Clinical results | Endpoints, charts | `MedicalWebPage` | `Drug` (with `MedicalTrial` refs) |
| I-SAFETY | Safety, side effects, ISI | "Side effects", "safety" | `MedicalWebPage` | `Drug` |
| I-DOSING | Dosing and administration | "Dosing", "how to take" | `MedicalWebPage` | `Drug` |
| I-IFU | Instructions for use | Step-by-step device/pen use | `MedicalWebPage` | `HowTo` |
| I-LABEL-DOC | PI, SmPC, PIL, Medication Guide | PDF / HTML label | `MedicalWebPage` | `DigitalDocument` |
| I-ACCESS | Savings, coverage, cost | "Savings", "copay" | `WebPage` | `Offer` / `Service` |
| I-SUPPORT | Patient support program | "Support program", nurse line | `WebPage` | `Service` |
| I-TRIAL | Single clinical trial | NCT number, eligibility | `MedicalWebPage` | `MedicalTrial` |
| I-PIPELINE | Pipeline overview | Phase columns | `CollectionPage` | `ItemList` |
| I-PUBLICATION | Publication, poster, abstract | DOI, journal | `WebPage` | `MedicalScholarlyArticle` |
| I-GUIDELINE | Guideline summary | Society name, grade | `MedicalWebPage` | `MedicalGuideline` |
| I-SRD | Standard medical response | "Standard response", references | `MedicalWebPage` | `DigitalDocument` |
| I-FAQ | Company-authored FAQ | Q&A list | `FAQPage` | `Question` list |
| I-VIDEO | Video-first page | Embedded player | `WebPage` / `MedicalWebPage` | `VideoObject` |
| I-TOOL | Calculator, checker, app | Interactive form | `WebPage` | `WebApplication` / `MedicalRiskCalculator` |
| I-LOCATOR | Find a doctor, site, pharmacy | Search by location | `SearchResultsPage` / `WebPage` | `ItemList` |
| I-PROFILE | Person bio (reviewer, clinician, leader, KOL) | Headshot, credentials | `ProfilePage` | `Person` / `IndividualPhysician` |
| I-SERVICE | Clinical service (provider) | "Our cardiology services" | `MedicalWebPage` | `MedicalProcedure` / `MedicalTherapy` / `MedicalClinic` |
| I-PRODUCT-COMMERCE | Buyable product | Price, add to cart | `ItemPage` | `Product` (+ `Drug` OTC / `DietarySupplement` / `MedicalDevice`) |
| I-CONTACT | Contact, medical information request | Forms, phone | `ContactPage` | `ContactPoint` |
| I-POLICY | Editorial, review, privacy, legal pages | Policy text | `WebPage` | `CreativeWork` (editorial policy) or none |
| I-GLOSSARY | Glossary | Term list | `WebPage` | `DefinedTermSet` |

### 5.3 Same intent, different site: how schema changes

| Intent | CORP-GLOBAL | BRAND-DTC | BRAND-HCP | MED-INFO / MED-AFFAIRS | PAT-AWARE | PROV-SYSTEM |
|---|---|---|---|---|---|---|
| Homepage | `WebPage` + `Corporation` + `WebSite` | `MedicalWebPage` about `Drug` (product-centric, ISI on page) | `MedicalWebPage` (`Clinician`) about `Drug` | `WebPage` + `WebSite` + `Organization` (portal, not medical) | `MedicalWebPage` about `MedicalCondition` | `WebPage` + `Hospital` + `WebSite` |
| Drug page | `ItemPage` + `Drug` stub (name, generic, manufacturer, PI link, market status) linking to brand site | `MedicalWebPage` + full `Drug` + `MedicalTherapy` wrapper | `MedicalWebPage` + full `Drug` + `clinicalPharmacology`, `DoseSchedule`, trial refs | `MedicalWebPage` + `DigitalDocument` (SRD) about `Drug` stub, with citations | Not permitted | `MedicalWebPage` about a service (`MedicalTherapy` e.g. infusion therapy); drug named generically, no promotion |
| Disease page | `CollectionPage` (therapeutic area) about `MedicalCondition` stub | `MedicalWebPage` + `MedicalCondition` with `possibleTreatment` → therapy wrapper (fair balance) | `MedicalCondition` with `pathophysiology`, `epidemiology`, `differentialDiagnosis` | `MedicalCondition` with full scientific properties, `citation`, `MedicalGuideline` | `MedicalCondition` with symptoms, risks, tests; `possibleTreatment` only `DrugClass` / `LifestyleModification` | `MedicalWebPage` + `MedicalCondition` + `MedicalClinic` department that treats it |
| Clinical evidence | `NewsArticle` about `MedicalTrial` | `MedicalWebPage` summarizing results with `MedicalTrial` refs and fair balance | `MedicalTrial` (full) + `MedicalScholarlyArticle` + `Table` | `MedicalScholarlyArticle` citations; `Event` for congress data | Not applicable | `MedicalTrial` where the hospital is a study site (`studyLocation`) |
| People | `Person` (leaders) with `jobTitle`, `worksFor` on `AboutPage` | `ProfilePage` for medical reviewer | `ProfilePage` for reviewer / speaker | `Person` with `hasCredential`, ORCID | `ProfilePage` for reviewer | `ProfilePage` + `IndividualPhysician` (`medicalSpecialty`, `usNPI`, `hospitalAffiliation`) |
| Event | `Event` (earnings call, AGM) | Rare | `Event` (promotional speaker program, disclosed) | `Event` (congress symposium, scientific) | `Event` (awareness day) | `Event` (community health talk) |
| FAQ | `FAQPage` (corporate) | `FAQPage` (MLR-approved, safety-linked) | `FAQPage` (HCP) | `FAQPage` (non-promotional) | `FAQPage` (disease) | `FAQPage` (visit, billing, services) |
| Contact | `ContactPage` + `ContactPoint` (media, IR, general) | `ContactPoint` (AE, medical info, support) | Same + MSL request | `ContactPage` (medical information request) | `ContactPoint` (sponsor contact) | `ContactPage` + NAP + appointment line |
| Video | `VideoObject` (corporate story) | `VideoObject` with ISI in video and transcript | `VideoObject` (MOA, data) | `VideoObject` (scientific presentation) | `VideoObject` (patient education) | `VideoObject` (procedure explainer) |

### 5.4 Selection flow

```mermaid
flowchart TD
    A[URL + rendered content] --> B[Step 1: Classify site archetype]
    B --> C[Step 2: Load profile rules]
    C --> D[Step 3: Classify page intent]
    D --> E[Step 4: Extract entities from visible approved content]
    E --> F{Entity allowed by profile?}
    F -- No --> G[Drop entity, log reason]
    F -- Yes --> H[Step 5: Select page node and mainEntity]
    H --> I[Step 6: Map permitted relationships]
    I --> J[Step 7: Enrich identifiers and sameAs]
    J --> K[Step 8: Validate syntax, vocabulary, profile rules, parity]
    K -- Fail --> L[Return to author with rule IDs]
    K -- Pass --> M[Step 9: Route to approver]
    M --> N[Step 10: Publish server-rendered JSON-LD and monitor]
```

### 5.5 Precedence rules

| # | Rule |
|---|---|
| 1 | Page intent decides the page node; site family decides what is allowed |
| 2 | Use the most specific type the visible content substantiates; fall back to the generic parent when unsure (`WebPage` over `MedicalWebPage`, `MedicalEntity` over a guessed subtype) |
| 3 | One `mainEntity` per page |
| 4 | Forbidden beats allowed: a profile prohibition overrides any extraction result |
| 5 | Jurisdiction beats template: a global template must not push one market's label facts to another |
| 6 | Schema.org validity does not guarantee Google rich results or AI visibility; validate against profile rules, not just the validator |

---

## Part 6. Cross-Site Entity Graph and Ownership

Most pharma companies run many domains. The entity graph only works if each entity has one owner and one `@id`.

### 6.1 `@id` ownership

| Entity | Owning site (archetype) | Canonical `@id` pattern | Referenced by |
|---|---|---|---|
| Parent company | CORP-GLOBAL | `https://www.company.com/#organization` | Every manufacturer site |
| Country legal entity | CORP-AFFILIATE | `https://www.company.de/#organization` (with `parentOrganization` → global) | Local brand and info sites |
| Approved product (per market) | Product master page on CORP-GLOBAL or the market's BRAND site | `https://www.company.com/medicines/brand/#drug` | BRAND-*, MED-INFO, CORP-NEWS |
| Brand | BRAND-DTC / BRAND-HCP | `https://www.brand.com/#brand` | Product node, CORP-GLOBAL portfolio |
| Investigational product | CORP-SCIENCE | `https://www.company.com/pipeline/code/#drug` | MED-TRIALS, CORP-NEWS |
| Clinical trial | MED-TRIALS | `https://trials.company.com/nct00000000/#trial` | CORP-SCIENCE, CORP-NEWS, BRAND-HCP |
| Condition | Most authoritative site that describes it fully (often MED-AFFAIRS or PAT-AWARE) | `https://medical.company.com/condition/#condition` | Within its allowed family only (see 6.2) |
| Medical reviewer | Site hosting the `ProfilePage` | `https://www.brand.com/reviewers/name/#person` | Pages that person reviewed |
| Executive | CORP-GLOBAL | `https://www.company.com/leadership/name/#person` | CORP-NEWS, CORP-IR |

### 6.2 Cross-reference permission matrix

Can a page on the row site reference the column entity?

| Source site | Company `Organization` | Approved `Drug` / `Brand` | Investigational `Drug` | `MedicalTrial` | Unbranded `MedicalCondition` |
|---|---|---|---|---|---|
| CORP-GLOBAL | Yes | Yes (stub, ISI if claims) | Yes (investigational label) | Yes | Yes |
| CORP-NEWS | Yes | Yes (fair balance per release) | Yes | Yes | Yes |
| CORP-SCIENCE | Yes | Yes (stub) | Yes | Yes | Yes |
| BRAND-DTC / BRAND-HCP | Yes | Yes | No | Yes (completed, on-label trials) | Yes (own condition node) |
| BRAND-PUBLIC-INFO | Yes | Yes (regulator-approved facts) | No | No | Limited |
| MED-INFO | Yes | Yes (stub) | Only in gated responses | Yes | Yes |
| MED-AFFAIRS | Yes | Conditional (scientific, non-promotional) | Conditional (scientific exchange) | Yes | Yes |
| MED-TRIALS | Yes | No (unless comparator) | Yes | Yes | Yes |
| PAT-AWARE / PAT-TOOLS | Conditional (see note) | **No** | **No** | No | Yes |
| CONS-* | Yes | No | No | No | Limited (permitted claims only) |

**Note on PAT-AWARE and the company node:** identifying the sponsor is normally expected for transparency. Where the company has a single product in that condition, naming the company can imply the product. Confirm the sponsor-identification approach with Regulatory for each market before adding `publisher` / `sponsor`.

### 6.3 Cross-domain `@id` rules

| # | Rule |
|---|---|
| X1 | Use absolute URLs on the owning domain as `@id` |
| X2 | Do not rely on crawlers to dereference an `@id` on another domain. When referencing, include a minimal stub: `@type`, `@id`, `name`, `sameAs` |
| X3 | Never redefine an entity's facts on a non-owning site; reference it |
| X4 | One `@id` per legal entity and per market product. A product approved in the US and EU with different labels gets one `@id` per market |
| X5 | Keep an entity master (spreadsheet, PIM or knowledge graph) mapping every `@id` to its identifiers, `sameAs` targets and owning URL |
| X6 | When a domain is retired, 301 the owning page and keep the same `@id` string on the new owner if the entity is unchanged |

### 6.4 Affiliate and multi-market structure

| Pattern | Schema |
|---|---|
| Global parent | `Corporation` + `MedicalOrganization`, `subOrganization` → each affiliate |
| Country affiliate | `MedicalOrganization` with its own `legalName`, `address`, `vatID`, `parentOrganization` → global |
| Market product | `Drug` per market with `legalStatus.applicableLocation`, `recognizingAuthority`, market `prescribingInfo` |
| Language variants | Same entity, separate page nodes per language, linked by `hreflang` (not by schema) |

---

## Part 7. Google Support Status Matrix

Google uses structured data for two things: **rich results** (visual features) and **understanding** (entity and content comprehension). A type with no rich result still feeds understanding, Knowledge Graph reconciliation and AI systems that read the markup.

### 7.1 Retired or restricted features (do not promise these to clients)

| Feature | Status | Date | Keep the markup? |
|---|---|---|---|
| FAQ rich results | Fully removed from Google Search | Stopped appearing 2026-05-07; Search Console report and Rich Results Test support removed June 2026; API support removed August 2026 | **Yes.** `FAQPage` is not deprecated as vocabulary. Bing and AI systems can still read it. |
| FAQ rich results (pre-2026) | Restricted to well-known authoritative government and health sites | August 2023 | N/A |
| HowTo rich results | Removed | 2023 | Optional. Vocabulary still valid. |
| ClaimReview rich result | Phased out | Announced 2025-06-12 | Valid vocabulary; low value for pharma |
| Course Info rich result | Phased out | Announced 2025-06-12 | `Course` still valid; Course list carousel separate |
| Book Actions, Estimated Salary, Learning Video, Special Announcement, Vehicle Listing | Phased out | Announced 2025-06-12 | Not relevant except Special Announcement (was used for COVID notices) |
| Practice Problem | Deprecated | November 2025 | Not relevant |
| Dataset | Used only by Google Dataset Search, not Google Search | Clarified November 2025 | **Yes** for RWE and clinical data portals |
| Sitelinks search box | Removed | November 2024 | `WebSite` + `SearchAction` still harmless |

### 7.2 Active Google rich results relevant to pharma and health

| Feature | Schema | Pharma use |
|---|---|---|
| Organization (logo, knowledge panel signals) | `Organization` / `MedicalOrganization` / `Corporation` | Corporate and brand sites |
| Site name | `WebSite` | All sites |
| Breadcrumb | `BreadcrumbList` | All sites |
| Article | `Article`, `NewsArticle`, `BlogPosting` | Newsroom, disease education, HCP articles |
| Video | `VideoObject` (+ `Clip`, `SeekToAction`) | MOA videos, patient stories, injection training |
| Event | `Event` | HCP webinars, congress symposia, patient events |
| Profile page | `ProfilePage` | Medical reviewer, KOL and author bio pages |
| Q&A page | `QAPage` | Only for genuine user-submitted Q&A (rare in pharma) |
| Discussion forum | `DiscussionForumPosting` | Patient communities (with AE monitoring) |
| Local business | `LocalBusiness` subtypes | Clinics, infusion centers, pharmacies, labs |
| Review snippet | `Review`, `AggregateRating` | Not on Rx products (see R6). Possible for OTC/consumer health where policy allows. |
| Product / Merchant listing | `Product`, `Offer` | OTC, supplements, consumer devices |
| Job posting | `JobPosting` | Careers sites |
| Image metadata | `ImageObject` | Licensing for medical illustrations |
| Speakable (beta) | `SpeakableSpecification` | News content |
| Course list | `Course` + `ItemList` | CME / medical education hubs |

### 7.3 What Google says about AI search and schema

Google's guidance on AI features states structured data is not required to appear in AI features and there is no special schema for them. Schema still matters for GEO because it removes ambiguity: it tells every machine reader exactly which drug, which condition, which company and which reviewer the page is about. Treat schema as entity infrastructure, not a ranking trick.

---

## Part 8. Full Health and Life Sciences Type Tree

All types below sit in the Schema.org health-lifesci area and are used with the standard `https://schema.org` context.

```
Thing
├── MedicalEntity
│   ├── AnatomicalStructure
│   │   ├── Bone
│   │   ├── BrainStructure
│   │   ├── Joint
│   │   ├── Ligament
│   │   ├── Muscle
│   │   ├── Nerve
│   │   └── Vessel
│   │       ├── Artery
│   │       ├── LymphaticVessel
│   │       └── Vein
│   ├── AnatomicalSystem
│   ├── DrugClass
│   ├── LifestyleModification
│   │   ├── Diet                      (also CreativeWork)
│   │   └── PhysicalActivity
│   │       └── ExercisePlan          (also CreativeWork)
│   ├── MedicalCause
│   ├── MedicalCondition
│   │   ├── InfectiousDisease
│   │   └── MedicalSignOrSymptom
│   │       ├── MedicalSign
│   │       │   └── VitalSign
│   │       └── MedicalSymptom
│   ├── MedicalContraindication
│   ├── MedicalDevice
│   ├── MedicalGuideline
│   │   ├── MedicalGuidelineContraindication
│   │   └── MedicalGuidelineRecommendation
│   ├── MedicalIndication
│   │   ├── ApprovedIndication
│   │   ├── PreventionIndication
│   │   └── TreatmentIndication
│   ├── MedicalIntangible
│   │   ├── DDxElement
│   │   ├── DoseSchedule
│   │   │   ├── MaximumDoseSchedule
│   │   │   ├── RecommendedDoseSchedule
│   │   │   └── ReportedDoseSchedule
│   │   ├── DrugCost
│   │   ├── DrugLegalStatus
│   │   ├── DrugStrength
│   │   ├── MedicalCode
│   │   ├── MedicalConditionStage
│   │   └── MedicalEnumeration        (see Part 19)
│   ├── MedicalProcedure
│   │   ├── DiagnosticProcedure
│   │   ├── PalliativeProcedure
│   │   ├── PhysicalExam
│   │   ├── SurgicalProcedure
│   │   └── TherapeuticProcedure
│   │       ├── MedicalTherapy
│   │       │   ├── OccupationalTherapy
│   │       │   ├── PalliativeProcedure
│   │       │   ├── PhysicalTherapy
│   │       │   ├── RadiationTherapy
│   │       │   └── RespiratoryTherapy
│   │       └── PsychologicalTreatment
│   ├── MedicalRiskEstimator
│   │   ├── MedicalRiskCalculator
│   │   └── MedicalRiskScore
│   ├── MedicalRiskFactor
│   ├── MedicalStudy
│   │   ├── MedicalObservationalStudy
│   │   └── MedicalTrial
│   ├── MedicalTest
│   │   ├── BloodTest
│   │   ├── ImagingTest
│   │   ├── MedicalTestPanel
│   │   └── PathologyTest
│   ├── Substance
│   │   ├── DietarySupplement         (also Product)
│   │   └── Drug                      (also Product)
│   └── SuperficialAnatomy
├── CreativeWork
│   ├── WebPage
│   │   └── MedicalWebPage
│   ├── Article
│   │   └── ScholarlyArticle
│   │       └── MedicalScholarlyArticle
│   └── HealthTopicContent            (WebContent subtype)
├── Organization
│   └── MedicalOrganization
│       ├── Dentist
│       ├── DiagnosticLab
│       ├── Hospital
│       ├── MedicalClinic
│       │   └── CovidTestingFacility
│       ├── Pharmacy
│       ├── Physician
│       │   ├── IndividualPhysician
│       │   └── PhysiciansOffice
│       └── VeterinaryCare
├── Place > LocalBusiness
│   └── MedicalBusiness               (CommunityHealth, Dentist, Dermatology, DietNutrition,
│                                      Emergency, Geriatric, Gynecologic, MedicalClinic,
│                                      Midwifery, Nursing, Obstetric, Oncologic, Optician,
│                                      Optometric, Otolaryngologic, Pediatric, Pharmacy,
│                                      Physiotherapy, PlasticSurgery, Podiatric, PrimaryCare,
│                                      Psychiatric, PublicHealth)
├── Intangible
│   ├── Audience
│   │   └── MedicalAudience           (also PeopleAudience)
│   │       └── Patient               (also Person)
│   ├── HealthInsurancePlan
│   ├── HealthPlanCostSharingSpecification
│   ├── HealthPlanFormulary
│   └── HealthPlanNetwork
└── Product
    ├── Drug
    └── DietarySupplement
```

### 8.1 Properties inherited by every MedicalEntity (Verified)

| Property | Expected type | Use |
|---|---|---|
| `code` | `MedicalCode` | ICD-10, ICD-11, SNOMED CT, MeSH, RxNorm, ATC, LOINC codes |
| `funding` | `Grant` | Funding source |
| `guideline` | `MedicalGuideline` | Related clinical guideline |
| `legalStatus` | `DrugLegalStatus`, `MedicalEnumeration`, `Text` | Regulatory or controlled-substance status |
| `medicineSystem` | `MedicineSystem` | `WesternConventional` for pharma |
| `recognizingAuthority` | `Organization` | FDA, EMA, MHRA, PMDA, CDSCO |
| `relevantSpecialty` | `MedicalSpecialty` | `Oncologic`, `Endocrine`, `Neurologic` etc. |
| `study` | `MedicalStudy` | Linked study or trial |

---

## Part 9. Category A: Foundation and Site-Wide Schemas

### A1. Organization family (P0)

| Type | When to use |
|---|---|
| `Organization` | Generic fallback |
| `Corporation` | Publicly listed pharma parent (adds `tickerSymbol`) |
| `MedicalOrganization` | Pharma/biotech company or brand operating entity when health is the core business |
| `Hospital`, `MedicalClinic`, `DiagnosticLab`, `Pharmacy` | Provider-side organizations |
| `NGO` | Patient advocacy groups, foundations |
| `ResearchOrganization` | CROs, academic research centers |
| `GovernmentOrganization` | Regulators when referenced (FDA, EMA) |

**Key properties**

| Property | Type | Pharma notes |
|---|---|---|
| `@id` | URL | `https://www.company.com/#organization` reused sitewide |
| `name`, `legalName`, `alternateName` | Text | Legal entity name exactly as on the PI "Manufactured by" / "Marketed by" lines |
| `url` | URL | Canonical homepage |
| `logo` | `ImageObject` / URL | Square, at least 112x112 px, crawlable |
| `sameAs` | URL[] | Wikidata, Wikipedia, LinkedIn, X, YouTube, SEC EDGAR, Crunchbase |
| `tickerSymbol` | Text | `Corporation` only. Format `NYSE: XXX` |
| `leiCode`, `duns`, `taxID`, `vatID` | Text | Strong disambiguation for parent entities |
| `parentOrganization` / `subOrganization` | `Organization` | Affiliates, country operating companies |
| `brand` | `Brand` / `Organization` | Portfolio brands (use carefully, see R4) |
| `address`, `location` | `PostalAddress` / `Place` | Global HQ |
| `contactPoint` | `ContactPoint`[] | Medical information, adverse event reporting, customer service, media |
| `foundingDate`, `founder` | Date / Person | Corporate history |
| `numberOfEmployees` | `QuantitativeValue` | Corporate |
| `areaServed` | Text / `Place` | Market scope for country sites |
| `knowsAbout` | Text / `Thing` | Therapeutic areas (e.g. "Oncology", "Obesity") |
| `ethicsPolicy`, `publishingPrinciples` | URL / `CreativeWork` | Editorial and medical review policy pages (strong trust signal) |
| `hasCredential` | `EducationalOccupationalCredential` | Certifications (e.g. HONcode was retired; use current accreditations only) |
| `award` | Text | Only verifiable awards |

### A2. ContactPoint (P0 for any product site)

| `contactType` value (free text, use consistently) | Required fields |
|---|---|
| `medical information` | `telephone`, `email`/`url`, `areaServed`, `availableLanguage`, `hoursAvailable` |
| `adverse event reporting` | `telephone`, `url` (reporting form), `areaServed` |
| `customer service` | `telephone`, `hoursAvailable` |
| `patient support program` | `telephone`, `url` |
| `media relations` | `email` |
| `investor relations` | `email`, `url` |

Also include the regulator reporting route as a visible link (e.g. FDA MedWatch in the US, Yellow Card in the UK). Model it as `significantLink` on the page, not as your own `ContactPoint`.

### A3. WebSite (P0)

| Property | Notes |
|---|---|
| `@id` | `https://www.brand.com/#website` |
| `name`, `alternateName` | Controls the Google "site name" |
| `url` | Root URL |
| `publisher` | `{"@id": "...#organization"}` |
| `inLanguage` | BCP 47 code (`en-US`, `de-DE`) |
| `potentialAction` | `SearchAction` with `target` and `query-input` (harmless, no longer a rich result) |
| `audience` | `MedicalAudience` for HCP-only sites |

### A4. WebPage family (P0)

| Type | Use |
|---|---|
| `WebPage` | Generic |
| `MedicalWebPage` | Any page whose main content is medical information (see Part 10) |
| `AboutPage` | Company about |
| `ContactPage` | Contact / medical information request |
| `FAQPage` | Visible Q&A authored by the company |
| `QAPage` | User-generated single question with answers |
| `ProfilePage` | Expert, author or reviewer bio |
| `CollectionPage` | Hubs, therapeutic area landing pages, resource libraries |
| `SearchResultsPage` | Internal search results (normally `noindex`) |
| `CheckoutPage` | Rare, OTC e-commerce only |
| `ItemPage` | A page about one product item |

### A5. BreadcrumbList (P0)

| Property | Notes |
|---|---|
| `itemListElement` | `ListItem` with `position`, `name`, `item` |
| Rule | Must match visible breadcrumbs and the URL hierarchy |

### A6. SiteNavigationElement and WPHeader/WPFooter (P3)

Valid vocabulary with no Google feature. Use only if your CMS emits it cleanly. Do not mark ISI as `WPFooter`; ISI is primary safety content.

### A7. ImageObject (P1)

| Property | Notes |
|---|---|
| `contentUrl`, `url` | Crawlable image URL |
| `caption` | Approved caption |
| `creditText`, `creator`, `copyrightNotice`, `license`, `acquireLicensePage` | Google image metadata feature |
| `representativeOfPage` | `true` for hero image |

---

## Part 10. Category B: Medical Page-Level Schemas

### B1. MedicalWebPage (P0 for medical content) (Verified)

**Hierarchy:** `Thing > CreativeWork > WebPage > MedicalWebPage`

| Property | Type | Source | Pharma notes |
|---|---|---|---|
| `medicalAudience` | `MedicalAudience`, `MedicalAudienceType` | MedicalWebPage | `Patient`, `Clinician`, `MedicalResearcher` |
| `aspect` | Text | MedicalWebPage | **Superseded** by `mainContentOfPage`. Use `HealthTopicContent` + `hasHealthAspect` instead for aspect tagging. |
| `lastReviewed` | Date | WebPage | Date of last medical/MLR review. Must match the visible "Last reviewed" date. |
| `reviewedBy` | `Person` / `Organization` | WebPage | Named medical reviewer with credentials |
| `specialty` | `Specialty` (`MedicalSpecialty`) | WebPage | e.g. `https://schema.org/Endocrine` |
| `about` | `Thing` | CreativeWork | The primary entity (`MedicalCondition`, `Drug`) |
| `mainEntity` | `Thing` | CreativeWork | Same as primary `about` entity when the page is "the page for" that entity |
| `mentions` | `Thing` | CreativeWork | Secondary entities named on the page |
| `audience` | `Audience` | CreativeWork | Same as `medicalAudience` for broader consumers |
| `author` | `Person` / `Organization` | CreativeWork | Content author |
| `publisher` | `Organization` | CreativeWork | `{"@id": "#organization"}` |
| `datePublished`, `dateModified` | Date | CreativeWork | Match visible dates |
| `citation` | `CreativeWork` / Text | CreativeWork | PI, pivotal trial publications, guidelines |
| `isBasedOn` | `CreativeWork` / URL | CreativeWork | The PI/SmPC the content is derived from |
| `breadcrumb` | `BreadcrumbList` | WebPage | Reference by `@id` |
| `primaryImageOfPage` | `ImageObject` | WebPage | Hero image |
| `significantLink` | URL | WebPage | PI, Medication Guide, ISI anchor, AE reporting |
| `relatedLink` | URL | WebPage | Related pages |
| `speakable` | `SpeakableSpecification` | WebPage | CSS selectors for summary and ISI |
| `inLanguage` | Text | CreativeWork | Locale |
| `isPartOf` | `WebSite` | CreativeWork | `{"@id": "#website"}` |
| `copyrightYear`, `copyrightHolder` | Number / Org | CreativeWork | Match footer |
| `identifier` | `PropertyValue` | Thing | Optional approval/job code |

### B2. HealthTopicContent (P2)

**Hierarchy:** `Thing > CreativeWork > WebContent > HealthTopicContent`

Use to tag which aspect of a health topic a page or section covers. Pair with `about` pointing to the `MedicalCondition` or `Drug`.

| Property | Type | Notes |
|---|---|---|
| `hasHealthAspect` | `HealthAspectEnumeration` | One or more aspects (see Part 19.15) |
| `about` | `Thing` | Topic entity |

**Aspect mapping for pharma page types**

| Page | `hasHealthAspect` |
|---|---|
| Condition overview | `OverviewHealthAspect` |
| Symptoms | `SymptomsHealthAspect` |
| Causes / risk factors | `CausesHealthAspect`, `RisksOrComplicationsHealthAspect` |
| Diagnosis / screening | `ScreeningHealthAspect`, `SeeDoctorHealthAspect` |
| Treatment options | `TreatmentsHealthAspect` |
| How the drug works (MOA) | `HowItWorksHealthAspect` |
| Dosing / administration | `UsageOrScheduleHealthAspect`, `HowOrWhereHealthAspect` |
| Side effects | `SideEffectsHealthAspect`, `SafetyHealthAspect` |
| Efficacy / trial results | `EffectivenessHealthAspect`, `BenefitsHealthAspect` |
| Ingredients / formulation | `IngredientsHealthAspect` |
| Pregnancy / lactation | `PregnancyHealthAspect` |
| Living with condition | `LivingWithHealthAspect`, `SelfCareHealthAspect` |
| Patient stories | `PatientExperienceHealthAspect` |
| Cost / access / savings | `GettingAccessHealthAspect` |
| Myths | `MisconceptionsHealthAspect` |
| Prognosis / stages | `PrognosisHealthAspect`, `StagesHealthAspect` |
| Types / subtypes | `TypesHealthAspect` |
| Prevention / vaccines | `PreventionHealthAspect` |
| Infectious disease spread | `ContagiousnessHealthAspect` |
| Allergy information | `AllergiesHealthAspect` |
| Related topics | `RelatedTopicsHealthAspect` |
| Off-label "may treat" | `MayTreatHealthAspect` (**do not use on promotional pages**, see R1) |

### B3. MedicalAudience and Patient (P1)

**Hierarchy:** `Audience > MedicalAudience` (also `PeopleAudience`); `MedicalAudience > Patient` (also `Person`)

| Property | Type | Use |
|---|---|---|
| `audienceType` | Text | Free text ("Adults with type 2 diabetes") |
| `healthCondition` | `MedicalCondition` | Condition of the audience |
| `requiredMinAge`, `requiredMaxAge` | Integer | Label age limits (e.g. pediatric indications) |
| `suggestedMinAge`, `suggestedMaxAge` | Number | Softer targeting |
| `requiredGender`, `suggestedGender` | Text | Gender-specific indications |
| `geographicArea` | `AdministrativeArea` | Market |
| `diagnosis` (Patient) | `MedicalCondition` | Patient-specific |
| `drug` (Patient) | `Drug` | Patient on therapy |

**HCP vs patient pattern**

| Site | `medicalAudience` value |
|---|---|
| Consumer / patient brand site | `{"@type": "Patient", "healthCondition": {...}}` |
| HCP site | `"https://schema.org/Clinician"` |
| Medical affairs / scientific exchange | `"https://schema.org/MedicalResearcher"` |
| Caregiver page | `{"@type": "MedicalAudience", "audienceType": "Caregivers"}` |

---

## Part 11. Category C: Product Schemas

### C1. Drug (P0 for branded product sites) (Verified)

**Hierarchy:** `Thing > Product > Drug` and `Thing > MedicalEntity > Substance > Drug`

Because `Drug` is also a `Product`, it can use `brand`, `manufacturer`, `gtin`, `identifier`, `additionalProperty`, `isRelatedTo` and other Product properties.

**Properties defined on Drug**

| Property | Expected type | Pharma notes |
|---|---|---|
| `activeIngredient` | Text | INN / USAN of each active ingredient |
| `administrationRoute` | Text | "subcutaneous", "oral", "intravenous" (label wording) |
| `alcoholWarning` | Text | Label alcohol warning |
| `availableStrength` | `DrugStrength` | Each approved strength |
| `breastfeedingWarning` | Text | PLLR lactation section summary |
| `clinicalPharmacology` | Text | Label section 12 summary (HCP pages) |
| `dosageForm` | Text | "solution for injection in prefilled pen", "tablet" |
| `doseSchedule` | `DoseSchedule` | Label dosing |
| `drugClass` | `DrugClass` | "GLP-1 receptor agonist", "PCSK9 inhibitor" |
| `drugUnit` | Text | Unit dispensed ("1 pen") |
| `foodWarning` | Text | Food interactions |
| `includedInHealthInsurancePlan` | `HealthInsurancePlan` | Formulary inclusion (rarely appropriate) |
| `interactingDrug` | `Drug` | Clinically significant interactions from label |
| `isAvailableGenerically` | Boolean | Generic availability |
| `isProprietary` | Boolean | `true` for branded |
| `labelDetails` | URL | Regulator label page (e.g. DailyMed SPL, EMA EPAR) |
| `legalStatus` | `DrugLegalStatus`, `MedicalEnumeration`, Text | Approval or controlled schedule per market |
| `maximumIntake` | `MaximumDoseSchedule` | Max dose |
| `mechanismOfAction` | Text | Approved MOA language |
| `nonProprietaryName` | Text | Generic name (with biologic suffix if any, e.g. "-xxxx" US four-letter suffix) |
| `overdosage` | Text | Label overdosage section |
| `pregnancyCategory` | `DrugPregnancyCategory` | **Legacy.** See R8. |
| `pregnancyWarning` | Text | PLLR pregnancy summary |
| `prescribingInfo` | URL | Full PI / SmPC URL (HTML preferred, PDF acceptable) |
| `prescriptionStatus` | `DrugPrescriptionStatus`, Text | `PrescriptionOnly` or `OTC` |
| `proprietaryName` | Text | Brand name (with registered mark in visible text only) |
| `relatedDrug` | `Drug` | Other formulations or the same molecule in a different brand |
| `rxcui` | Text | RxNorm concept ID (US) |
| `warning` | Text, URL | Boxed warning text and/or Warnings and Precautions URL |

**Useful inherited properties**

| Property | From | Notes |
|---|---|---|
| `name` | Thing | Brand name + generic: "Brandname (genericname)" |
| `description` | Thing | Approved indication statement, verbatim |
| `brand` | Product | `Brand` node with `@id` |
| `manufacturer` | Product | `{"@id": "#organization"}` |
| `identifier` | Thing | NDC, UNII, EU product number via `PropertyValue` |
| `code` | MedicalEntity | ATC code, SNOMED CT product code |
| `recognizingAuthority` | MedicalEntity | FDA, EMA |
| `relevantSpecialty` | MedicalEntity | Specialty enum |
| `guideline` | MedicalEntity | Guidelines that include the drug |
| `study` | MedicalEntity | Pivotal trials |
| `sameAs` | Thing | Wikidata, DrugBank, regulator page |
| `subjectOf` | Thing | PI document, MOA video, pivotal publication |
| `image` | Thing | Product/pen image (approved) |

**Critical modeling fact (Verified):** `indication`, `contraindication`, `adverseOutcome` and `seriousAdverseOutcome` are **not** properties of `Drug`. They live on `MedicalTherapy` / `TherapeuticProcedure` / `MedicalDevice`. Use the **Drug Therapy Wrapper Pattern** (C2) to express them.

### C2. Drug Therapy Wrapper Pattern (P1)

Use a `MedicalTherapy` node to carry indication, contraindication and adverse outcomes, and link it to the `Drug`.

| Node | Property | Value |
|---|---|---|
| `MedicalTherapy` | `name` | "Brandname therapy for [approved indication]" |
| | `drug` | `{"@id": "#drug"}` |
| | `indication` | `ApprovedIndication` node(s), verbatim label wording |
| | `contraindication` | `MedicalContraindication` node(s) or Text |
| | `adverseOutcome` | `MedicalEntity` / `MedicalSignOrSymptom` for common adverse reactions |
| | `seriousAdverseOutcome` | Serious risks from Warnings and Precautions |
| | `doseSchedule` | `DoseSchedule` |
| | `duplicateTherapy` | Therapies that should not be co-administered |
| `MedicalCondition` | `possibleTreatment` | `{"@id": "#therapy"}` or `{"@id": "#drug"}` |
| | `drug` | `{"@id": "#drug"}` |

This gives fair balance in the graph: benefit (`indication`) and risk (`contraindication`, `adverseOutcome`, `seriousAdverseOutcome`) are in the same node.

### C3. Supporting drug nodes (Vocabulary)

| Type | Key properties | Notes |
|---|---|---|
| `DrugClass` | `drug`, `name`, `code` | Pharmacologic class; ATC level 4 code |
| `DrugStrength` | `activeIngredient`, `strengthValue`, `strengthUnit`, `availableIn` (`AdministrativeArea`), `maximumIntake` | One node per strength |
| `DoseSchedule` | `doseValue`, `doseUnit`, `frequency`, `targetPopulation` | Use `RecommendedDoseSchedule`, `MaximumDoseSchedule`, `ReportedDoseSchedule` subtypes |
| `DrugLegalStatus` | `applicableLocation` (`AdministrativeArea`), `name` | "Approved by FDA for prescription use in the United States" |
| `DrugCost` | `costPerUnit`, `costCurrency`, `costCategory` (`DrugCostCategory`), `costOrigin`, `applicableLocation`, `drugUnit` | Only with legal approval (R7) |
| `ApprovedIndication` | `name`, `description`, `code` | Verbatim label indication |
| `TreatmentIndication` / `PreventionIndication` | same | Use for unapproved general content, never for promotional pages |
| `MedicalContraindication` | `name`, `description` | Verbatim contraindications |
| `Brand` | `name`, `logo`, `slogan`, `sameAs` | Brand entity separate from `Drug` |

### C4. Biologics, biosimilars and vaccines

Schema.org has no dedicated Biologic, Biosimilar or Vaccine type. Use `Drug` with:

| Need | Property pattern |
|---|---|
| Biologic | `drugClass` = "Monoclonal antibody" etc.; `nonProprietaryName` with suffix; `code` ATC |
| Biosimilar | `relatedDrug` = reference product `Drug`; `description` states biosimilar/interchangeable status exactly as approved |
| Vaccine | `Drug` + `drugClass` "Vaccine"; `MedicalTherapy` wrapper with `indication` = `PreventionIndication`/`ApprovedIndication`; `MedicalCondition` (`InfectiousDisease`) uses `primaryPrevention` → therapy |
| Cell and gene therapy | `Drug` + `drugClass`; `administrationRoute`; `MedicalProcedure` for the administration procedure if visible |
| Combination product (drug + device) | `Drug` for the drug, `MedicalDevice` for the delivery device, linked via `isRelatedTo` / `isAccessoryOrSparePartFor` (Product properties) |

### C5. OTC drugs (P1)

Same `Drug` type with `prescriptionStatus: "https://schema.org/OTC"`. OTC can use `Offer` and, where policy and regulation allow, `Review`/`AggregateRating` and Google merchant features. Drug Facts label sections map to: `activeIngredient`, `description` (Uses), `warning` (Warnings), `doseSchedule` (Directions), `additionalProperty` (Inactive ingredients).

### C6. DietarySupplement (P1 for consumer health)

**Hierarchy:** `Product > DietarySupplement` and `MedicalEntity > Substance > DietarySupplement`

| Property | Type |
|---|---|
| `activeIngredient` | Text |
| `isProprietary` | Boolean |
| `legalStatus` | `DrugLegalStatus` / `MedicalEnumeration` / Text |
| `maximumIntake` | `MaximumDoseSchedule` |
| `mechanismOfAction` | Text |
| `nonProprietaryName`, `proprietaryName` | Text |
| `recommendedIntake` | `RecommendedDoseSchedule` |
| `safetyConsideration` | Text |
| `targetPopulation` | Text |

Do not model supplement-disease treatment claims (`possibleTreatment`) unless the claim is legally permitted in that market.

### C7. MedicalDevice (P0 for MedTech, P1 for drug-device combos)

**Hierarchy:** `Thing > MedicalEntity > MedicalDevice`

| Property | Type | Notes |
|---|---|---|
| `adverseOutcome` | `MedicalEntity` | Device complications |
| `contraindication` | `MedicalContraindication` / Text | |
| `indication` | `MedicalIndication` | Cleared/approved intended use |
| `postOp`, `preOp` | Text | Procedure instructions |
| `procedure` | Text | How it is used |
| `seriousAdverseOutcome` | `MedicalEntity` | |
| `code` | `MedicalCode` | GMDN, FDA product code |
| `identifier` | `PropertyValue` | UDI-DI, 510(k) number, PMA number, CE certificate |
| `legalStatus` | `DrugLegalStatus` / Text | "FDA 510(k) cleared", "CE marked under EU MDR" |
| `recognizingAuthority` | `Organization` | FDA, Notified Body |

Consumer devices (glucose monitors, pens) can also be modeled as `Product` with `additionalType: "https://schema.org/MedicalDevice"` when you need Product/Offer features.

### C8. Diagnostics (IVD) and companion diagnostics

| Entity | Type |
|---|---|
| The test kit (product) | `MedicalDevice` (+ `Product` via `additionalType` if sold) |
| The test as a clinical concept | `MedicalTest` / `PathologyTest` / `BloodTest` |
| Companion diagnostic link | `MedicalTest.usedToDiagnose` → `MedicalCondition`; `Drug.subjectOf` or `MedicalTherapy.mentions` the test; visible label statement required |
| Biomarker | `MedicalTest` with `code` (LOINC) and `normalRange` |

---

## Part 12. Category D: Disease and Condition Schemas

### D1. MedicalCondition (P0 for disease pages)

**Hierarchy:** `Thing > MedicalEntity > MedicalCondition`

| Property | Type | Notes |
|---|---|---|
| `alternateName` | Text | Lay names, abbreviations (e.g. "T2D", "high cholesterol") |
| `associatedAnatomy` | `AnatomicalStructure`, `AnatomicalSystem`, `SuperficialAnatomy` | Organs affected |
| `cause` | `MedicalCause` | Etiology |
| `differentialDiagnosis` | `DDxElement` | HCP content |
| `drug` | `Drug` | Drugs used for the condition |
| `epidemiology` | Text | Prevalence statement with citation |
| `expectedPrognosis` | Text | |
| `naturalProgression` | Text | |
| `pathophysiology` | Text | Disease mechanism |
| `possibleComplication` | Text | |
| `possibleTreatment` | `Drug`, `DrugClass`, `LifestyleModification`, `MedicalTherapy` (Verified) | Branded pages only for on-label product |
| `primaryPrevention` | `MedicalTherapy` | Vaccines, prevention |
| `riskFactor` | `MedicalRiskFactor` | |
| `secondaryPrevention` | `MedicalTherapy` | Recurrence prevention |
| `signOrSymptom` | `MedicalSignOrSymptom` | |
| `stage` | `MedicalConditionStage` | `stageAsNumber`, `subStageSuffix` |
| `status` | `EventStatusType`, `MedicalStudyStatus`, Text | Rarely used for conditions |
| `typicalTest` | `MedicalTest` | Diagnostic tests |
| `code` | `MedicalCode` | ICD-10-CM, ICD-11, SNOMED CT, MeSH, Orphanet (rare disease) |
| `relevantSpecialty` | `MedicalSpecialty` | |
| `sameAs` | URL | Wikidata, MeSH, MedlinePlus, NIH GARD, Orphanet |

**Branded vs unbranded rule (R4):**

| Page | `possibleTreatment` / `drug` |
|---|---|
| Unbranded disease awareness | Only `DrugClass` or `LifestyleModification` or general `MedicalTherapy` nodes. No product. |
| Branded condition page on product site | May link to your `Drug` with the wrapper pattern, plus fair balance |
| Corporate therapeutic area page | Link to `Drug` only if the approved product is listed visibly with safety information |

### D2. InfectiousDisease (P1 for vaccines and anti-infectives)

| Property | Type |
|---|---|
| `infectiousAgent` | Text |
| `infectiousAgentClass` | `InfectiousAgentClass` |
| `transmissionMethod` | Text |

### D3. Signs and symptoms

| Type | Extra properties |
|---|---|
| `MedicalSignOrSymptom` | `possibleTreatment` |
| `MedicalSign` | `identifyingExam` (`PhysicalExam`), `identifyingTest` (`MedicalTest`) |
| `MedicalSymptom` | (inherits) |
| `VitalSign` | (inherits) e.g. blood pressure |

### D4. Causes, risks and risk tools

| Type | Key properties |
|---|---|
| `MedicalCause` | `causeOf` |
| `MedicalRiskFactor` | `increasesRiskOf` |
| `MedicalRiskEstimator` | `estimatesRiskOf`, `includedRiskFactor` |
| `MedicalRiskCalculator` | Interactive risk tools (e.g. CV risk calculators) |
| `MedicalRiskScore` | `algorithm` |
| `DDxElement` | `diagnosis`, `distinguishingSign` |
| `MedicalConditionStage` | `stageAsNumber`, `subStageSuffix` |

### D5. Anatomy

| Type | Key properties |
|---|---|
| `AnatomicalStructure` | `associatedPathophysiology`, `bodyLocation`, `connectedTo`, `diagram`, `partOfSystem`, `relatedCondition`, `relatedTherapy`, `subStructure` |
| `AnatomicalSystem` | `associatedPathophysiology`, `comprisedOf`, `relatedCondition`, `relatedStructure`, `relatedTherapy` |
| `SuperficialAnatomy` | `associatedPathophysiology`, `relatedAnatomy`, `relatedCondition`, `relatedTherapy`, `significance` |
| Subtypes | `Bone`, `BrainStructure`, `Joint` (`biomechnicalClass`, `functionalClass`, `structuralClass`), `Ligament`, `Muscle` (`antagonist`, `bloodSupply`, `insertion`, `muscleAction`, `nerve`), `Nerve` (`branch`, `nerveMotor`, `sensoryUnit`, `sourcedFrom`), `Vessel`, `Artery`, `Vein`, `LymphaticVessel` |

### D6. Lifestyle

| Type | Key properties |
|---|---|
| `LifestyleModification` | (base) |
| `Diet` | `dietFeatures`, `endorsers`, `expertConsiderations`, `physiologicalBenefits`, `risks` |
| `PhysicalActivity` | `associatedAnatomy`, `category` (`PhysicalActivityCategory`), `epidemiology`, `pathophysiology` |
| `ExercisePlan` | `activityDuration`, `activityFrequency`, `additionalVariable`, `exerciseType`, `intensity`, `repetitions`, `restPeriods`, `workload` |

---

## Part 13. Category E: Therapy, Procedure and Diagnostic Test Schemas

### E1. MedicalProcedure family

| Type | Key properties | Use |
|---|---|---|
| `MedicalProcedure` | `bodyLocation`, `followup`, `howPerformed`, `preparation`, `procedureType` (`MedicalProcedureType`), `status` | Base |
| `DiagnosticProcedure` | inherits | Biopsy, endoscopy |
| `SurgicalProcedure` | inherits | Surgery |
| `PalliativeProcedure` | inherits | Palliative care |
| `PhysicalExam` | inherits (also enumeration) | Exam types |
| `TherapeuticProcedure` | `adverseOutcome`, `doseSchedule`, `drug` | Infusion, injection procedure |
| `MedicalTherapy` | `contraindication`, `duplicateTherapy`, `seriousAdverseOutcome` (+ `indication`) | Drug therapy wrapper |
| `PsychologicalTreatment` | inherits | Behavioral therapies |
| `RadiationTherapy`, `PhysicalTherapy`, `OccupationalTherapy`, `RespiratoryTherapy` | inherits | |

### E2. MedicalTest family

| Type | Key properties |
|---|---|
| `MedicalTest` | `affectedBy` (`Drug`), `normalRange`, `signDetected`, `usedToDiagnose`, `usesDevice` |
| `BloodTest` | inherits (e.g. HbA1c, LDL-C) |
| `ImagingTest` | `imagingTechnique` (`MedicalImagingTechnique`) |
| `PathologyTest` | `tissueSample` |
| `MedicalTestPanel` | `subTest` |

Use `code` with LOINC for lab tests.

---

## Part 14. Category F: Clinical Evidence Schemas

### F1. MedicalStudy and MedicalTrial (P0 for trial sites and pipeline) (Verified)

**Hierarchy:** `Thing > MedicalEntity > MedicalStudy > MedicalTrial`

| Property | Type | Defined on | Notes |
|---|---|---|---|
| `trialDesign` | `MedicalTrialDesign` | MedicalTrial | Randomized, double-blinded, placebo-controlled etc. (multiple allowed) |
| `healthCondition` | `MedicalCondition` | MedicalStudy | Condition studied |
| `sponsor` | `Organization` / `Person` | MedicalStudy | Sponsor company |
| `status` | `EventStatusType`, `MedicalStudyStatus`, Text | MedicalStudy | `Recruiting`, `Completed` etc. Keep in sync with the registry. |
| `studyLocation` | `AdministrativeArea` | MedicalStudy | Countries/states |
| `studySubject` | `MedicalEntity` | MedicalStudy | Investigational product (`Drug`) |
| `identifier` | `PropertyValue` | Thing | NCT number, EU CT number, ISRCTN, CTRI, jRCT, protocol ID |
| `code` | `MedicalCode` | MedicalEntity | Condition codes |
| `funding` | `Grant` | MedicalEntity | |
| `url`, `sameAs` | URL | Thing | ClinicalTrials.gov / CTIS record URL |
| `name`, `alternateName` | Text | Thing | Official title and acronym (e.g. "STEP 1") |
| `description` | Text | Thing | Brief summary from registry |

**Trial phase:** there is no `phase` property on current `MedicalTrial`. Put phase in `name`/`alternateName` (e.g. "Phase 3") and in `description`. Do not invent a property.

**Investigational product rule (R1):** an investigational drug node must not carry `prescriptionStatus`, `legalStatus` of approved, or `possibleTreatment` links. Mark it as `Drug` with `name` = code name (e.g. "ABC-1234") and `description` "Investigational. Not approved by any regulatory authority."

### F2. MedicalObservationalStudy (P2)

| Property | Type |
|---|---|
| `studyDesign` | `MedicalObservationalStudyDesign` (`CohortStudy`, `Registry`, `CrossSectional` etc.) |

Use for real-world evidence studies, registries, post-marketing studies.

### F3. MedicalScholarlyArticle (P1 for HCP and medical affairs)

| Property | Type | Notes |
|---|---|---|
| `publicationType` | Text | "Randomized Controlled Trial", "Meta-Analysis", "Review" |
| `about` | `Drug` / `MedicalCondition` | Subject entities |
| `author` | `Person` | Authors |
| `isPartOf` | `PublicationIssue` / `Periodical` | Journal |
| `identifier` / `sameAs` | `PropertyValue` / URL | DOI, PMID, PMCID |
| `datePublished` | Date | |
| `citation` | `CreativeWork` | |
| `funder`, `sponsor` | `Organization` | Industry funding disclosure |

Congress posters and abstracts: `ScholarlyArticle` or `CreativeWork` with `additionalType` "Poster", `recordedAt`/`about` → the congress `Event`.

### F4. MedicalGuideline (P2)

| Type | Key properties |
|---|---|
| `MedicalGuideline` | `evidenceLevel` (`MedicalEvidenceLevel`), `evidenceOrigin`, `guidelineDate`, `guidelineSubject` |
| `MedicalGuidelineRecommendation` | `recommendationStrength` |
| `MedicalGuidelineContraindication` | inherits |

Cite third-party guidelines (ADA, ESC, NCCN, NICE) only as they are published. Do not paraphrase a recommendation into the schema.

### F5. Dataset (P2 for RWE, data sharing portals)

| Property | Notes |
|---|---|
| `name`, `description`, `creator`, `license`, `distribution` (`DataDownload`), `variableMeasured`, `temporalCoverage`, `spatialCoverage`, `measurementTechnique`, `isAccessibleForFree`, `conditionsOfAccess` | Google Dataset Search only |

---

## Part 15. Category G: Provider, HCP and Expert Schemas

### G1. Person as medical author / reviewer (P0 for E-E-A-T)

| Property | Type | Notes |
|---|---|---|
| `@id` | URL | `https://www.brand.com/reviewers/jane-doe/#person` |
| `name` | Text | Full name |
| `honorificPrefix`, `honorificSuffix` | Text | "Dr.", "MD, PhD" |
| `jobTitle` | Text | "Medical Director, Cardiometabolic" |
| `worksFor` / `affiliation` | `Organization` | Employer, hospital |
| `alumniOf` | `EducationalOrganization` | Medical school |
| `hasCredential` | `EducationalOccupationalCredential` | `credentialCategory` ("Board certification"), `recognizedBy` (board) |
| `hasOccupation` | `Occupation` | `occupationalCategory` (O*NET-SOC / ISCO-08 code) |
| `knowsAbout` | Text / `Thing` | Specialties, conditions |
| `identifier` | `PropertyValue` | NPI (US), GMC number (UK), ORCID |
| `sameAs` | URL | ORCID, LinkedIn, Doximity, institution profile, PubMed author search |
| `image` | `ImageObject` | Headshot |
| `description` | Text | Bio |

Pair with `ProfilePage` (`mainEntity` = Person) on bio pages. Disclose compensation/relationship visibly if the reviewer is a paid consultant.

### G2. Physician (restructured in Schema.org v24) (Verified)

| Type | Represents | Notes |
|---|---|---|
| `Physician` | Now a subtype of `MedicalOrganization` only | Has `usNPI`, `occupationalCategory`, `hospitalAffiliation`, `medicalSpecialty`, `availableService` |
| `IndividualPhysician` | An individual doctor | Adds `practicesAt` |
| `PhysiciansOffice` | A doctor's office as a place/business | Use with `address`, `openingHoursSpecification` |

Use in HCP locators, "find a specialist" tools, KOL pages. For employed medical reviewers, `Person` is cleaner.

### G3. Provider organizations and locations

| Type | Use in pharma | Key properties |
|---|---|---|
| `Hospital` | Trial sites, centers of excellence | `availableService`, `healthcareReportingData`, `medicalSpecialty` |
| `MedicalClinic` | Infusion centers, treatment centers | `availableService`, `medicalSpecialty` |
| `Pharmacy` | Specialty pharmacy network | `address`, `telephone`, `openingHoursSpecification` |
| `DiagnosticLab` | Genetic/biomarker testing partners | `availableTest` |
| `MedicalBusiness` subtypes | Local listings | LocalBusiness properties |

Common locator properties: `address`, `geo`, `telephone`, `openingHoursSpecification`, `areaServed`, `isAcceptingNewPatients`, `healthPlanNetworkId`, `medicalSpecialty`, `availableService`.

---

## Part 16. Category H: Content Format Schemas

### H1. Article family (P1)

| Type | Use |
|---|---|
| `Article` | Disease education, HCP articles |
| `MedicalScholarlyArticle` | Publications |
| `NewsArticle` | Press releases, newsroom |
| `BlogPosting` | Corporate blog |
| `Report` | Sustainability, ESG, annual reports |

Required for Google Article: `headline`, `image`, `datePublished`, `dateModified`, `author` (with `url` to bio). Add `reviewedBy`/`lastReviewed` on the page node.

### H2. FAQPage (P1 for GEO, no Google rich result)

| Property | Notes |
|---|---|
| `mainEntity` | `Question` nodes with `name` and `acceptedAnswer` (`Answer` with `text`) |
| Rule | Q&A must be visible and MLR-approved. Answers that mention benefits must include safety context or link to ISI. |
| GEO value | Clean question-answer pairs are easy for AI systems to extract and quote |

### H3. QAPage (P3)

Only for one user-submitted question with answers (e.g. patient community). Not for company FAQs.

### H4. HowTo (P2 for GEO, no Google rich result)

| Use | Properties |
|---|---|
| Injection / pen instructions, device setup, storage | `step` (`HowToStep` with `text`, `image`, `url`), `supply`, `tool`, `totalTime` |
| Rule | Must mirror the approved Instructions for Use (IFU) exactly |

### H5. VideoObject (P1)

| Property | Notes |
|---|---|
| `name`, `description`, `thumbnailUrl`, `uploadDate`, `duration` (ISO 8601), `contentUrl`, `embedUrl` | Required/recommended for Google video |
| `transcript` | Full approved transcript (high GEO value) |
| `hasPart` (`Clip`) | Key moments: `name`, `startOffset`, `endOffset`, `url` |
| `potentialAction` (`SeekToAction`) | Auto key moments |
| `about` | `Drug` / `MedicalCondition` |
| `regionsAllowed` | Market restriction |
| `isFamilyFriendly`, `inLanguage` | |
| Rule | Videos with benefit claims must contain ISI in-video and on page |

### H6. AudioObject and podcasts (P3)

`AudioObject`, `PodcastSeries`, `PodcastEpisode` with `transcript`.

### H7. DigitalDocument (P1 for PI, Medication Guide, IFU)

| Property | Notes |
|---|---|
| `@type` | `DigitalDocument` (or `TextDigitalDocument`) |
| `name` | "Full Prescribing Information" / "Medication Guide" / "Instructions for Use" / "SmPC" / "Patient Information Leaflet" |
| `url`, `encodingFormat` | `application/pdf` or `text/html` |
| `about` | `{"@id": "#drug"}` |
| `dateModified` | Label revision date |
| `publisher` | Organization |
| `inLanguage` | Locale |

Link from `Drug.prescribingInfo` and `Drug.subjectOf`.

### H8. Event (P1 for HCP education)

| Property | Notes |
|---|---|
| `name`, `startDate`, `endDate`, `eventStatus`, `eventAttendanceMode` | Required for Google |
| `location` | `Place` (physical) or `VirtualLocation` (online) |
| `organizer`, `sponsor` | Company and/or medical society |
| `performer` | Speaker `Person` |
| `audience` | `MedicalAudience` / `Clinician` |
| `isAccessibleForFree`, `offers` | Registration |
| `about` | `MedicalCondition` / `Drug` |
| `superEvent` | Congress (e.g. ADA, ASCO, ESC) for satellite symposia |

### H9. Course (P2 for CME / medical education)

| Property | Notes |
|---|---|
| `name`, `description`, `provider` | Accredited provider |
| `hasCourseInstance` | `CourseInstance` with `courseMode`, `courseSchedule` |
| `educationalCredentialAwarded` | e.g. "AMA PRA Category 1 Credit" (only if accredited) |
| `audience` | `Clinician` |
| `offers` | Free/paid |

### H10. SpeakableSpecification (P2)

`cssSelector` or `xpath` pointing to summary and ISI blocks. Useful for voice and AI summarization.

### H11. Other content types

| Type | Use |
|---|---|
| `Claim` (pending) | Fact-check style content; low value for pharma |
| `ItemList` | Pipeline lists, product portfolio lists, resource lists |
| `Table` | Data tables (dosing tables) |
| `JobPosting` | Careers (Google rich result) |
| `DiscussionForumPosting` | Patient communities |
| `Quiz` | Disease knowledge quizzes |
| `WebApplication` / `SoftwareApplication` | Patient apps, HCP calculators, digital therapeutics (with `applicationCategory: "HealthApplication"` / `"MedicalApplication"`) |
| `MobileApplication` | Companion apps |

---

## Part 17. Category I: Corporate, Pipeline, IR and Newsroom Schemas

Corporate site archetypes (CORP-*) and their profiles are defined in Parts 2.3 and 4.3. This part lists the schema per corporate page.

| Page | Primary schema | Supporting schema |
|---|---|---|
| Corporate home | `Corporation` / `MedicalOrganization`, `WebSite` | `ContactPoint`, `sameAs`, `subOrganization`, `brand` |
| About / leadership | `AboutPage` | `Person` (executives) with `jobTitle`, `worksFor` |
| Therapeutic area page | `CollectionPage` | `about` → `MedicalCondition`; `ItemList` of products |
| Pipeline | `CollectionPage` + `ItemList` | `MedicalTrial` per program; investigational `Drug` nodes; `trialDesign`, `status`, `healthCondition` |
| Product portfolio | `CollectionPage` + `ItemList` | `Drug` references |
| Newsroom article | `NewsArticle` | `about` → `Drug` / `MedicalTrial`; `publisher`; `dateline` |
| Investor relations | `WebPage` | `Corporation.tickerSymbol`; `Event` for earnings calls; `Report` for filings |
| ESG / sustainability | `Report` | `about`, `publisher`, `datePublished` |
| Careers | `JobPosting` | `hiringOrganization`, `jobLocation`, `baseSalary`, `datePosted`, `validThrough` |
| Partnering / BD | `WebPage` | `ContactPoint` (business development) |
| Locations | `Place` / `Organization` with `address` | `geo` |

---

## Part 18. Category J: Access, Coverage and Patient Support Schemas

| Need | Schema | Key properties | Notes |
|---|---|---|---|
| Patient support program (PSP) | `Service` | `name`, `serviceType`, `provider`, `audience` (`Patient`), `areaServed`, `availableChannel` (`ServiceChannel`), `termsOfService`, `isRelatedTo` (Drug) | Hub services, nurse educators, adherence |
| Copay / savings card | `Offer` or `Service` | `eligibleRegion`, `eligibilityToWorkRequirement` (no), `description` with eligibility, `termsOfService` | Eligibility text must match approved terms (e.g. commercial insurance only, government program exclusions) |
| Free drug / PAP | `Service` | `audience`, `termsOfService` | |
| Insurance plan inclusion | `HealthInsurancePlan` | `healthPlanId`, `includesHealthPlanFormulary`, `includesHealthPlanNetwork`, `contactPoint` | Usually for payer sites, not manufacturer sites |
| Formulary detail | `HealthPlanFormulary` | `healthPlanDrugTier`, `healthPlanCostSharing`, `offersPrescriptionByMail` | |
| Cost sharing | `HealthPlanCostSharingSpecification` | `healthPlanCoinsuranceRate`, `healthPlanCopay`, `healthPlanPharmacyCategory` | |
| Specialty pharmacy locator | `Pharmacy` | address, hours | |
| Telehealth partner | `MedicalBusiness` / `Service` | | Disclose partnership |
| Medical information request | `ContactPage` + `ContactPoint` | | |
| Adverse event reporting | `ContactPoint` | `contactType: "adverse event reporting"` | Mandatory visible pathway |

---

## Part 19. Medical Enumeration Reference

All are subtypes of `MedicalEnumeration` unless noted (Verified list of subtypes). Use the full URL as the value, e.g. `"https://schema.org/PrescriptionOnly"`.

### 19.1 MedicalSpecialty (Verified)

`Anesthesia`, `Cardiovascular`, `CommunityHealth`, `Dentistry`, `Dermatology`, `DietNutrition`, `Emergency`, `Endocrine`, `Gastroenterologic`, `Genetic`, `Geriatric`, `Gynecologic`, `Hematologic`, `Infectious`, `LaboratoryScience`, `Midwifery`, `Musculoskeletal`, `Neurologic`, `Nursing`, `Obstetric`, `Oncologic`, `Optometric`, `Otolaryngologic`, `Pathology`, `Pediatric`, `PharmacySpecialty`, `Physiotherapy`, `PlasticSurgery`, `Podiatric`, `PrimaryCare`, `Psychiatric`, `PublicHealth`, `Pulmonary`, `Radiography`, `Renal`, `RespiratoryTherapy`, `Rheumatologic`, `SpeechPathology`, `Surgical`, `Toxicologic`, `Urologic`

**Therapeutic area mapping**

| Therapeutic area | Specialty value(s) |
|---|---|
| Obesity, diabetes | `Endocrine`, `DietNutrition`, `PrimaryCare` |
| Cardiovascular, lipids | `Cardiovascular` |
| Oncology | `Oncologic`, `Hematologic` |
| Neurology, Alzheimer's | `Neurologic`, `Geriatric` |
| Psychiatry | `Psychiatric` |
| Immunology, rheumatology | `Rheumatologic`, `Dermatology`, `Gastroenterologic` |
| Rare disease, genetic | `Genetic` |
| Vaccines, infectious disease | `Infectious`, `PublicHealth` |
| Respiratory | `Pulmonary` |
| Nephrology | `Renal` |
| Bone health | `Musculoskeletal` |
| Women's health | `Gynecologic`, `Obstetric` |

### 19.2 MedicalAudienceType (Verified)

`Clinician`, `MedicalResearcher`

### 19.3 DrugPrescriptionStatus

`OTC`, `PrescriptionOnly`

### 19.4 DrugPregnancyCategory (legacy, see R8)

`FDAcategoryA`, `FDAcategoryB`, `FDAcategoryC`, `FDAcategoryD`, `FDAcategoryX`, `FDAnotEvaluated`

### 19.5 DrugCostCategory

`ReimbursementCap`, `Retail`, `Wholesale`

### 19.6 MedicalStudyStatus (Verified)

`ActiveNotRecruiting`, `Completed`, `EnrollingByInvitation`, `NotYetRecruiting`, `Recruiting`, `ResultsAvailable`, `ResultsNotAvailable`, `Suspended`, `Terminated`, `Withdrawn`

**Registry mapping (ClinicalTrials.gov status to schema)**

| Registry status | Schema value |
|---|---|
| Not yet recruiting | `NotYetRecruiting` |
| Recruiting | `Recruiting` |
| Enrolling by invitation | `EnrollingByInvitation` |
| Active, not recruiting | `ActiveNotRecruiting` |
| Completed | `Completed` (+ `ResultsAvailable` if posted) |
| Suspended | `Suspended` |
| Terminated | `Terminated` |
| Withdrawn | `Withdrawn` |

### 19.7 MedicalTrialDesign (Verified)

`DoubleBlindedTrial`, `InternationalTrial`, `MultiCenterTrial`, `OpenTrial`, `PlaceboControlledTrial`, `RandomizedTrial`, `SingleBlindedTrial`, `SingleCenterTrial`, `TripleBlindedTrial`

### 19.8 MedicalObservationalStudyDesign

`CaseSeries`, `CohortStudy`, `CrossSectional`, `Longitudinal`, `Observational`, `Registry`

### 19.9 MedicalEvidenceLevel

`EvidenceLevelA`, `EvidenceLevelB`, `EvidenceLevelC`

### 19.10 MedicineSystem

`Ayurvedic`, `Chiropractic`, `Homeopathic`, `Osteopathic`, `TraditionalChinese`, `WesternConventional`

### 19.11 MedicalDevicePurpose

`Diagnostic`, `Therapeutic`

### 19.12 MedicalImagingTechnique

`CT`, `MRI`, `PET`, `Radiography`, `Ultrasound`, `XRay`

### 19.13 MedicalProcedureType

`NoninvasiveProcedure`, `PercutaneousProcedure`

### 19.14 InfectiousAgentClass

`Bacteria`, `Fungus`, `MulticellularParasite`, `Prion`, `Protozoa`, `Virus`

### 19.15 HealthAspectEnumeration (Verified, subtype of `Enumeration`, not `MedicalEnumeration`)

`AllergiesHealthAspect`, `BenefitsHealthAspect`, `CausesHealthAspect`, `ContagiousnessHealthAspect`, `EffectivenessHealthAspect`, `GettingAccessHealthAspect`, `HowItWorksHealthAspect`, `HowOrWhereHealthAspect`, `IngredientsHealthAspect`, `LivingWithHealthAspect`, `MayTreatHealthAspect`, `MisconceptionsHealthAspect`, `OverviewHealthAspect`, `PatientExperienceHealthAspect`, `PregnancyHealthAspect`, `PreventionHealthAspect`, `PrognosisHealthAspect`, `RelatedTopicsHealthAspect`, `RisksOrComplicationsHealthAspect`, `SafetyHealthAspect`, `ScreeningHealthAspect`, `SeeDoctorHealthAspect`, `SelfCareHealthAspect`, `SideEffectsHealthAspect`, `StagesHealthAspect`, `SymptomsHealthAspect`, `TreatmentsHealthAspect`, `TypesHealthAspect`, `UsageOrScheduleHealthAspect`

### 19.16 PhysicalExam

`Abdomen`, `Appearance`, `CardiovascularExam`, `Ear`, `Eye`, `Genitourinary`, `Head`, `Lung`, `MusculoskeletalExam`, `Neck`, `Neuro`, `Nose`, `Skin`, `Throat`

### 19.17 PhysicalActivityCategory (subtype of `Enumeration`)

`AerobicActivity`, `AnaerobicActivity`, `Balance`, `Flexibility`, `LeisureTimeActivity`, `OccupationalActivity`, `StrengthTraining`

### 19.18 Non-medical enumerations used in pharma graphs

| Enumeration | Values used |
|---|---|
| `EventStatusType` | `EventScheduled`, `EventCancelled`, `EventPostponed`, `EventRescheduled`, `EventMovedOnline` |
| `EventAttendanceModeEnumeration` | `OfflineEventAttendanceMode`, `OnlineEventAttendanceMode`, `MixedEventAttendanceMode` |
| `ItemAvailability` | `InStock`, `OutOfStock`, `Discontinued`, `LimitedAvailability` etc. (OTC only) |
| `DayOfWeek` | For `hoursAvailable` / `openingHoursSpecification` |

---

## Part 20. Medical Identifier and Code System Reference

The biggest GEO lever in pharma schema: give machines unambiguous IDs.

### 20.1 How to express each identifier

| Identifier | Applies to | Schema pattern |
|---|---|---|
| RxNorm RxCUI | Drug (US) | `"rxcui": "123456"` (dedicated property) |
| NDC | Drug package (US) | `identifier` → `{"@type":"PropertyValue","propertyID":"NDC","value":"xxxxx-xxxx-xx"}` |
| UNII | Active ingredient | `identifier` → `PropertyValue` `propertyID: "UNII"` |
| ATC code | Drug, DrugClass | `code` → `{"@type":"MedicalCode","codeValue":"A10BJ06","codingSystem":"ATC"}` |
| SNOMED CT | Drug, condition, procedure | `code` → `MedicalCode` `codingSystem: "SNOMED CT"` |
| ICD-10-CM / ICD-10 | Condition | `code` → `MedicalCode` `codingSystem: "ICD-10-CM"` or `"ICD-10"` |
| ICD-11 | Condition | `code` → `MedicalCode` `codingSystem: "ICD-11"` |
| MeSH | Drug, condition | `code` → `MedicalCode` `codingSystem: "MeSH"`; `sameAs` MeSH URL |
| LOINC | Lab tests | `code` → `MedicalCode` `codingSystem: "LOINC"` |
| Orphanet ORPHAcode | Rare disease | `code` → `MedicalCode` `codingSystem: "Orphanet"` |
| OMIM | Genetic condition | `code` → `MedicalCode` `codingSystem: "OMIM"` |
| GMDN | Device | `code` → `MedicalCode` `codingSystem: "GMDN"` |
| UDI-DI | Device | `identifier` → `PropertyValue` `propertyID: "UDI-DI"` |
| FDA NDA / BLA / ANDA number | Drug approval | `identifier` → `PropertyValue` `propertyID: "FDA Application Number"` |
| 510(k) / PMA / De Novo | Device | `identifier` → `PropertyValue` |
| EU product number (EMEA/H/C/xxxx) | Drug (EU) | `identifier` → `PropertyValue` `propertyID: "EMA Product Number"` |
| NCT number | Trial | `identifier` → `PropertyValue` `propertyID: "NCT"` |
| EU CT number (CTIS) | Trial | `identifier` → `PropertyValue` `propertyID: "EU CT"` |
| ISRCTN, CTRI, jRCT, ChiCTR, ANZCTR | Trial | `identifier` → `PropertyValue` |
| DOI | Publication | `identifier` → `PropertyValue` `propertyID: "DOI"`; `sameAs` `https://doi.org/...` |
| PMID / PMCID | Publication | `identifier` → `PropertyValue` |
| NPI | US physician | `usNPI` on `Physician`; `identifier` on `Person` |
| ORCID | Researcher | `sameAs` ORCID URL |
| LEI | Company | `leiCode` |
| Ticker | Company | `tickerSymbol` |

### 20.2 sameAs authority targets

| Entity | Recommended `sameAs` targets |
|---|---|
| Company | Wikidata, Wikipedia, LinkedIn, SEC EDGAR company page, official social profiles |
| Drug | Wikidata, DrugBank, DailyMed (US label), EMA EPAR page (EU), MedlinePlus drug page, PubChem (small molecules) |
| Condition | Wikidata, MeSH, MedlinePlus, NIH GARD / Orphanet (rare), WHO fact sheet |
| Trial | ClinicalTrials.gov record, CTIS record |
| Person | ORCID, institutional profile, LinkedIn |

Only link to authority pages that describe exactly the same entity. A Wikidata item for the molecule is not the same entity as the brand in a specific market; use the most specific item available.

---

## Part 21. Page Type to Schema Mapping Matrix

This is the flat lookup. For how the same page type changes by site, see Part 5.3. Archetype codes are defined in Part 2.3.

| # | Page type | Site archetype(s) | Page node | Primary entity (`mainEntity`/`about`) | Supporting nodes | Priority |
|---|---|---|---|---|---|---|
| 1 | Corporate homepage | CORP-GLOBAL, CORP-AFFILIATE | `WebPage` | `Corporation` / `MedicalOrganization` | `WebSite`, `ContactPoint`, `ImageObject` logo | P0 |
| 2 | Brand homepage (US Rx, consumer) | BRAND-DTC | `MedicalWebPage` | `Drug` | `Brand`, `MedicalTherapy` wrapper, `MedicalCondition`, `DigitalDocument` (PI), `Organization` ref, `BreadcrumbList` | P0 |
| 3 | Brand homepage (HCP) | BRAND-HCP | `MedicalWebPage` (`medicalAudience: Clinician`) | `Drug` | `DoseSchedule`, `DrugStrength`, `MedicalTrial` refs, `MedicalScholarlyArticle` | P0 |
| 4 | How it works (MOA) | BRAND-DTC, BRAND-HCP | `MedicalWebPage` + `HealthTopicContent` (`HowItWorksHealthAspect`) | `Drug` | `VideoObject`, `DrugClass` | P1 |
| 5 | Efficacy / clinical results | BRAND-DTC, BRAND-HCP | `MedicalWebPage` | `Drug` | `MedicalTrial`, `MedicalScholarlyArticle`, fair-balance wrapper | P1 |
| 6 | Safety / side effects | BRAND-DTC, BRAND-HCP | `MedicalWebPage` (`SideEffectsHealthAspect`) | `Drug` | `MedicalTherapy` wrapper with `adverseOutcome`, `seriousAdverseOutcome` | P0 |
| 7 | Dosing / administration | BRAND-DTC, BRAND-HCP | `MedicalWebPage` (`UsageOrScheduleHealthAspect`) | `Drug` | `DoseSchedule`, `HowTo` (IFU), `VideoObject` | P1 |
| 8 | Prescribing Information page | BRAND-*, BRAND-PUBLIC-INFO, CORP-GLOBAL | `MedicalWebPage` | `DigitalDocument` | `Drug` ref | P0 |
| 9 | Savings / cost / access | BRAND-ACCESS | `WebPage` (`GettingAccessHealthAspect`) | `Service` / `Offer` | `Drug` ref, `ContactPoint` | P1 |
| 10 | Patient support program | BRAND-ACCESS | `WebPage` | `Service` | `ContactPoint`, `Patient` audience | P1 |
| 11 | Unbranded condition overview | PAT-AWARE, ECO-PUBLISHER | `MedicalWebPage` (`OverviewHealthAspect`) | `MedicalCondition` | `MedicalSignOrSymptom`, `MedicalRiskFactor`, `MedicalTest`, `DrugClass` (no product) | P0 |
| 12 | Symptoms page | PAT-AWARE, BRAND-DTC | `MedicalWebPage` (`SymptomsHealthAspect`) | `MedicalCondition` | `MedicalSymptom`, `MedicalSign` | P1 |
| 13 | Diagnosis / screening page | PAT-AWARE, PROV-SYSTEM | `MedicalWebPage` (`ScreeningHealthAspect`) | `MedicalCondition` | `MedicalTest`, `DiagnosticProcedure` | P1 |
| 14 | Risk assessment tool | PAT-TOOLS | `WebPage` | `MedicalRiskCalculator` / `WebApplication` | `MedicalCondition` | P2 |
| 15 | Doctor discussion guide | PAT-TOOLS, BRAND-DTC | `MedicalWebPage` (`SeeDoctorHealthAspect`) | `DigitalDocument` | `MedicalCondition` | P2 |
| 16 | FAQ page | All | `FAQPage` | `Question` list | `about` → `Drug`/`MedicalCondition` | P1 |
| 17 | Patient stories | BRAND-DTC, PAT-SUPPORT | `MedicalWebPage` (`PatientExperienceHealthAspect`) | `VideoObject` / `Article` | Disclosure that patients are compensated if true | P2 |
| 18 | Clinical trial listing | MED-TRIALS, CORP-SCIENCE | `CollectionPage` | `ItemList` of `MedicalTrial` | `MedicalCondition` | P0 |
| 19 | Single trial page | MED-TRIALS | `MedicalWebPage` | `MedicalTrial` | investigational `Drug`, `Organization` sponsor, `Place`/`AdministrativeArea` | P0 |
| 20 | Pipeline | CORP-SCIENCE, CORP-IR | `CollectionPage` | `ItemList` | `MedicalTrial`, investigational `Drug` | P1 |
| 21 | Publications library | MED-PUBS, MED-AFFAIRS | `CollectionPage` | `ItemList` of `MedicalScholarlyArticle` | `Person` authors | P2 |
| 22 | Congress hub | MED-AFFAIRS, CORP-NEWS | `CollectionPage` | `Event` | `ScholarlyArticle` (posters) | P2 |
| 23 | HCP webinar | BRAND-HCP, MED-EDU | `WebPage` | `Event` | `Person` speakers, `Course` if CME | P1 |
| 24 | Medical reviewer bio | All health archetypes | `ProfilePage` | `Person` | `EducationalOccupationalCredential` | P0 |
| 25 | Editorial / medical review policy | All | `WebPage` | `CreativeWork` | Linked from `Organization.publishingPrinciples` | P1 |
| 26 | Newsroom article | CORP-NEWS | `WebPage` | `NewsArticle` | `Drug`/`MedicalTrial` refs | P1 |
| 27 | Investor page | CORP-IR | `WebPage` | `Corporation` | `Event` (earnings), `Report` | P2 |
| 28 | Careers listing | CORP-CAREERS | `WebPage` | `JobPosting` | `Organization` | P2 |
| 29 | Find a specialist / site locator | BRAND-HCP, MED-TRIALS, PROV-* | `SearchResultsPage` or `WebPage` | `ItemList` of `IndividualPhysician` / `MedicalClinic` | `geo`, `address` | P2 |
| 30 | Device product page | CONS-DEVICE | `MedicalWebPage` | `MedicalDevice` (+ `Product`) | `HowTo`, `DigitalDocument` (IFU) | P0 |
| 31 | OTC product page | CONS-OTC | `WebPage` | `Drug` (`OTC`) + `Product` features | `Offer`, `Review` (if allowed) | P0 |
| 32 | Supplement product page | CONS-SUPP | `WebPage` | `DietarySupplement` | `Offer` | P0 |
| 33 | Glossary | All | `DefinedTermSet` page | `DefinedTerm` list | `MedicalCondition` refs | P2 |
| 34 | Medical information request | MED-INFO, CORP-GLOBAL | `ContactPage` | `ContactPoint` | | P1 |
| 35 | ISI page (standalone) | BRAND-DTC, BRAND-HCP | `MedicalWebPage` (`SafetyHealthAspect`) | `Drug` | `speakable` | P0 |

---

## Part 22. Web Structure and Information Architecture

### 22.1 URL and hierarchy patterns

| Site type | Recommended structure |
|---|---|
| Branded consumer | `/` > `/about-[condition]/` > `/how-[brand]-works/` > `/results/` > `/side-effects/` > `/taking-[brand]/` > `/savings-and-support/` > `/faq/` > `/prescribing-information/` |
| Branded HCP | `/hcp/` > `/hcp/efficacy/` > `/hcp/safety/` > `/hcp/dosing/` > `/hcp/moa/` > `/hcp/access/` > `/hcp/resources/` |
| Unbranded | Separate domain or `/learn/` with no brand navigation, no brand logo, no product links |
| Corporate | `/` > `/science/` > `/pipeline/` > `/medicines/` > `/news/` > `/investors/` > `/careers/` > `/responsibility/` |
| Country sites | ccTLD (`.de`, `.fr`) or subfolder (`/de-de/`) with `hreflang`. Never one page serving multiple markets' label content. |

### 22.2 Structural rules

| # | Rule |
|---|---|
| S1 | One topic per URL. One `mainEntity` per page. |
| S2 | Flat depth: key pages within 3 clicks of home |
| S3 | Descriptive, stable slugs in lowercase with hyphens. Never change slugs on relaunch without 301s. |
| S4 | HCP and patient content on separate URLs (not toggled on one URL) so each has its own `medicalAudience` |
| S5 | PI as HTML page plus PDF. HTML is parseable and linkable by section anchors. |
| S6 | ISI present in HTML on every promotional page (not only in an iframe, image or JS-only drawer) |
| S7 | Breadcrumbs on every page below home, matching `BreadcrumbList` |
| S8 | Internal links with descriptive anchors between condition, product, safety and PI pages |
| S9 | Hub pages (`CollectionPage`) for each therapeutic area and content type |
| S10 | HCP gate ("Are you a healthcare professional?") must not block crawlers from public HCP content. Use a dismissible interstitial, not a redirect or login. Gated content that must stay private: `noindex` and real authentication. |

### 22.3 Headings and on-page structure (GEO-ready)

| Element | Standard |
|---|---|
| H1 | One per page, contains the primary entity name |
| H2 | Question-led where natural ("What is [condition]?", "How does [brand] work?") |
| Answer block | First 40 to 60 words under each H2 answer the question directly |
| Lists and tables | Dosing, side effect frequencies, trial endpoints in HTML tables (not images) |
| Citations | Visible footnotes to PI sections and publications; mirrored in `citation` |
| Dates | Visible "Last reviewed" and "Last updated" |
| Approval code | Visible job/approval code in footer |

---

## Part 23. Technical SEO Layer

### 23.1 Crawl and index controls

| Control | Standard |
|---|---|
| `robots.txt` | Allow all public content. Disallow internal search, faceted parameters, staging. Declare sitemap(s). |
| XML sitemaps | Separate sitemaps for pages, PDFs (PI, Med Guide), videos, images, news (newsroom). Accurate `<lastmod>`. |
| Video sitemap | For MOA and patient videos hosted on-site |
| News sitemap | Newsroom, last 48 hours of articles |
| Canonical | Self-referencing `rel="canonical"` on every indexable page. PDFs: `Link: <url>; rel="canonical"` HTTP header pointing to the HTML PI page if you want HTML ranked. |
| `hreflang` | Reciprocal, with `x-default`. Only between pages with equivalent content in the same regulatory context. |
| Meta robots | `index, follow` default; `noindex` for gated, thank-you, search results, duplicate print views |
| `max-snippet`, `max-image-preview:large`, `max-video-preview:-1` | Allow full snippets so safety context can be shown |
| `data-nosnippet` | Do not apply to ISI or safety content |
| Status codes | 200 for live, 301 for moved, 410 for withdrawn products, 404 otherwise. Never soft-404. |
| Withdrawn / discontinued product | Keep a page explaining status, or 410. Update `Drug` schema (`legalStatus`, description) before removal. |
| IndexNow | Enable for Bing, Yandex, Seznam, Naver fast discovery (Bing powers Copilot and other AI search grounding) |
| URL parameters | Strip tracking params via canonicals; avoid session IDs |

### 23.2 Rendering

| Rule | Detail |
|---|---|
| Server-side render critical content | Body copy, ISI, headings, JSON-LD in initial HTML |
| Do not inject JSON-LD via tag manager | Many AI crawlers do not execute JavaScript; Google renders but with delay |
| Hydration parity | Rendered DOM equals server HTML for schema and content |
| Lazy loading | Do not lazy-load ISI or primary text |
| Accordions | Content in accordions must be in the DOM on load |

### 23.3 Performance (Core Web Vitals)

| Metric | Good threshold (75th percentile) |
|---|---|
| LCP (Largest Contentful Paint) | 2.5 s or less |
| INP (Interaction to Next Paint) | 200 ms or less |
| CLS (Cumulative Layout Shift) | 0.1 or less |

Pharma-specific: sticky ISI drawers and cookie/consent banners are the most common CLS and INP problems. Reserve space for the ISI tray.

### 23.4 Security, privacy and accessibility

| Area | Standard |
|---|---|
| HTTPS | Everywhere, HSTS |
| Consent management | Consent banner must not block crawler access to content |
| Health data privacy | No health-condition signals passed to ad pixels without consent (HIPAA, US state health privacy laws, GDPR special category data) |
| Accessibility | WCAG 2.2 AA. European Accessibility Act applies to many consumer-facing digital services in the EU from 28 June 2025. |
| Alt text | Descriptive for all medical illustrations; charts also as HTML tables |

### 23.5 Mobile

Mobile-first indexing: identical content, schema and ISI on mobile.

### 23.6 Images and media

| Rule | Detail |
|---|---|
| Formats | WebP/AVIF with fallbacks |
| File names | Descriptive (`brand-pen-instructions-step-3.webp`) |
| Image sitemap | For product, device and MOA images |
| `ImageObject` licensing | `license`, `acquireLicensePage`, `creditText` for medical illustrations |

### 23.7 PDF hygiene (PI, Medication Guide, IFU, SmPC)

| Rule | Detail |
|---|---|
| Text-based PDFs | No scanned images |
| PDF metadata | Title, Subject, Author set correctly |
| Tagged PDF | For accessibility and structure |
| Stable URL | One permanent URL per document; update in place with versioning in the file, not new URLs |
| HTML twin | HTML version of PI with section anchors (e.g. `#section-5-1`) |

---

## Part 24. Technical GEO Layer (AI Search)

### 24.1 AI crawler access matrix

Decide per crawler. Blocking training crawlers does not automatically block search/retrieval crawlers, and the reverse.

| Operator | User agent | Purpose | Typical pharma decision |
|---|---|---|---|
| Google | `Googlebot` | Search and AI Overviews / AI Mode | Allow |
| Google | `Google-Extended` (robots token) | Controls use for Gemini model training and grounding outside Search | Business decision |
| Bing / Microsoft | `Bingbot` | Bing Search, Copilot grounding | Allow |
| OpenAI | `OAI-SearchBot` | ChatGPT search results | Allow |
| OpenAI | `ChatGPT-User` | User-initiated fetches | Allow |
| OpenAI | `GPTBot` | Model training | Business decision |
| Anthropic | `Claude-SearchBot` | Search indexing for Claude | Allow |
| Anthropic | `Claude-User` | User-initiated fetches | Allow |
| Anthropic | `ClaudeBot` | Model training | Business decision |
| Perplexity | `PerplexityBot` | Search indexing | Allow |
| Perplexity | `Perplexity-User` | User-initiated fetches | Allow |
| Apple | `Applebot` / `Applebot-Extended` | Siri/Spotlight; training opt-out token | Allow / decision |
| Meta | `meta-externalagent` | AI training and features | Business decision |
| Common Crawl | `CCBot` | Open dataset used by many models | Business decision |

Verify current user-agent strings in each operator's documentation before editing `robots.txt`; they change. Check WAF/CDN bot rules too: many pharma sites block AI crawlers at the CDN without knowing.

### 24.2 Entity clarity (the main GEO job of schema)

| # | Action |
|---|---|
| G1 | Every brand, molecule, condition and company has one canonical `@id` and a full set of `sameAs` and codes (Part 20) |
| G2 | Brand name and generic name appear together in `name`, visible H1 and first paragraph |
| G3 | Indication statement identical across schema, page copy, PI, press releases and Wikidata |
| G4 | Approval dates, regulators and markets explicit (`legalStatus` with `applicableLocation`, `recognizingAuthority`) |
| G5 | Wikidata item for the brand/molecule kept accurate (via legitimate, disclosed edits or through medical information channels) |
| G6 | Company knowledge panel claimed and consistent |

### 24.3 Content extractability

| # | Pattern |
|---|---|
| X1 | Question-led H2s with direct answers in the first sentences |
| X2 | Facts in HTML tables (dosing, AE frequencies, endpoints) |
| X3 | Every statistic carries its source in the same sentence or an adjacent footnote |
| X4 | Safety information adjacent to every benefit statement, in text (not image) |
| X5 | Short, self-contained paragraphs (each chunk makes sense alone) |
| X6 | Video transcripts on page and in `transcript` |
| X7 | Glossary with `DefinedTerm` for technical terms |

### 24.4 Freshness and consistency signals

| Signal | Implementation |
|---|---|
| `dateModified` | Updates only when content materially changes |
| `lastReviewed` | Updates on every medical review cycle |
| Label updates | Within days of a label change: update PI, schema, safety copy, FAQs together |
| Sitemap `lastmod` | Mirrors `dateModified` |

### 24.5 llms.txt

`/llms.txt` is a community proposal (a markdown index of key pages for LLMs). No major AI search operator has confirmed using it for ranking or retrieval. Low cost to add; do not present it to clients as a proven lever. If used, list the PI, ISI, indication, dosing and safety pages first.

### 24.6 Measurement hooks

| Metric | Source |
|---|---|
| AI crawler hits by user agent | Server/CDN logs |
| AI referral traffic | Analytics referrers (chatgpt.com, perplexity.ai, copilot.microsoft.com, gemini.google.com, claude.ai) |
| Citation share and answer accuracy | AEO/GEO platforms (e.g. Profound) and manual prompt audits |
| Structured data errors | Search Console enhancement reports, Schema Markup Validator |

---

## Part 25. JSON-LD Template Library

Archetype codes in brackets show which profile each template belongs to. All templates use the fictional company **Exampla Therapeutics** and fictional drug **Examplimab**. Replace every value with approved, visible content. Do not ship placeholder text.

### T1. Sitewide graph: Organization + WebSite (P0) [CORP-GLOBAL, all manufacturer sites]

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": ["Corporation", "MedicalOrganization"],
      "@id": "https://www.exampla.com/#organization",
      "name": "Exampla Therapeutics",
      "legalName": "Exampla Therapeutics, Inc.",
      "url": "https://www.exampla.com/",
      "logo": {
        "@type": "ImageObject",
        "@id": "https://www.exampla.com/#logo",
        "url": "https://www.exampla.com/assets/logo-512.png",
        "width": 512,
        "height": 512
      },
      "tickerSymbol": "NASDAQ: EXMP",
      "leiCode": "LEI-PLACEHOLDER",
      "foundingDate": "2010",
      "address": {
        "@type": "PostalAddress",
        "streetAddress": "100 Example Way",
        "addressLocality": "Boston",
        "addressRegion": "MA",
        "postalCode": "02100",
        "addressCountry": "US"
      },
      "knowsAbout": ["Obesity", "Type 2 diabetes", "Cardiovascular disease"],
      "publishingPrinciples": "https://www.exampla.com/medical-review-policy/",
      "contactPoint": [
        {
          "@type": "ContactPoint",
          "contactType": "medical information",
          "telephone": "+1-800-000-0000",
          "url": "https://www.exampla.com/medical-information/",
          "areaServed": "US",
          "availableLanguage": ["en", "es"],
          "hoursAvailable": {
            "@type": "OpeningHoursSpecification",
            "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
            "opens": "08:00",
            "closes": "20:00"
          }
        },
        {
          "@type": "ContactPoint",
          "contactType": "adverse event reporting",
          "telephone": "+1-800-000-0001",
          "url": "https://www.exampla.com/report-a-side-effect/",
          "areaServed": "US"
        }
      ],
      "sameAs": [
        "https://www.wikidata.org/wiki/Q0000000",
        "https://www.linkedin.com/company/exampla",
        "https://www.youtube.com/@exampla"
      ]
    },
    {
      "@type": "WebSite",
      "@id": "https://www.exampla.com/#website",
      "url": "https://www.exampla.com/",
      "name": "Exampla Therapeutics",
      "inLanguage": "en-US",
      "publisher": { "@id": "https://www.exampla.com/#organization" }
    }
  ]
}
```

### T2. Branded Rx product page: MedicalWebPage + Drug + therapy wrapper + fair balance (P0) [BRAND-DTC]

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "MedicalWebPage",
      "@id": "https://www.examplimab.com/#webpage",
      "url": "https://www.examplimab.com/",
      "name": "Examplimab (examplitide) injection | Official Patient Site",
      "inLanguage": "en-US",
      "isPartOf": { "@id": "https://www.examplimab.com/#website" },
      "about": { "@id": "https://www.examplimab.com/#drug" },
      "mainEntity": { "@id": "https://www.examplimab.com/#drug" },
      "mentions": { "@id": "https://www.examplimab.com/#condition" },
      "medicalAudience": {
        "@type": "Patient",
        "healthCondition": { "@id": "https://www.examplimab.com/#condition" }
      },
      "specialty": "https://schema.org/Endocrine",
      "lastReviewed": "2026-11-15",
      "reviewedBy": { "@id": "https://www.examplimab.com/reviewers/jane-doe/#person" },
      "datePublished": "2024-03-01",
      "dateModified": "2026-11-15",
      "publisher": { "@id": "https://www.exampla.com/#organization" },
      "significantLink": [
        "https://www.examplimab.com/prescribing-information/",
        "https://www.examplimab.com/medication-guide/",
        "https://www.examplimab.com/#isi"
      ],
      "speakable": {
        "@type": "SpeakableSpecification",
        "cssSelector": ["#indication", "#isi"]
      },
      "breadcrumb": { "@id": "https://www.examplimab.com/#breadcrumb" }
    },
    {
      "@type": "Drug",
      "@id": "https://www.examplimab.com/#drug",
      "name": "Examplimab (examplitide)",
      "proprietaryName": "Examplimab",
      "nonProprietaryName": "examplitide",
      "description": "[Verbatim approved indication statement]",
      "isProprietary": true,
      "isAvailableGenerically": false,
      "prescriptionStatus": "https://schema.org/PrescriptionOnly",
      "activeIngredient": "examplitide",
      "dosageForm": "solution for injection in a single-dose prefilled pen",
      "administrationRoute": "subcutaneous",
      "drugClass": {
        "@type": "DrugClass",
        "name": "[Approved pharmacologic class]"
      },
      "mechanismOfAction": "[Approved MOA statement]",
      "availableStrength": [
        {
          "@type": "DrugStrength",
          "activeIngredient": "examplitide",
          "strengthValue": 1,
          "strengthUnit": "mg/0.5 mL",
          "availableIn": { "@type": "Country", "name": "United States" }
        }
      ],
      "doseSchedule": {
        "@type": "RecommendedDoseSchedule",
        "doseValue": 1,
        "doseUnit": "mg",
        "frequency": "once weekly",
        "targetPopulation": "[Label population]"
      },
      "warning": "[Verbatim boxed warning text, if any]",
      "pregnancyWarning": "[Approved pregnancy summary]",
      "breastfeedingWarning": "[Approved lactation summary]",
      "prescribingInfo": "https://www.examplimab.com/prescribing-information/",
      "labelDetails": "https://dailymed.nlm.nih.gov/dailymed/[setid]",
      "legalStatus": {
        "@type": "DrugLegalStatus",
        "name": "Approved by the US FDA for prescription use",
        "applicableLocation": { "@type": "Country", "name": "United States" }
      },
      "recognizingAuthority": {
        "@type": "GovernmentOrganization",
        "name": "U.S. Food and Drug Administration",
        "sameAs": "https://www.wikidata.org/wiki/Q204711"
      },
      "rxcui": "[RxCUI]",
      "code": {
        "@type": "MedicalCode",
        "codeValue": "[ATC code]",
        "codingSystem": "ATC"
      },
      "identifier": [
        { "@type": "PropertyValue", "propertyID": "NDC", "value": "[NDC]" },
        { "@type": "PropertyValue", "propertyID": "FDA Application Number", "value": "[BLA/NDA number]" }
      ],
      "brand": {
        "@type": "Brand",
        "@id": "https://www.examplimab.com/#brand",
        "name": "Examplimab"
      },
      "manufacturer": { "@id": "https://www.exampla.com/#organization" },
      "relevantSpecialty": "https://schema.org/Endocrine",
      "subjectOf": [
        { "@id": "https://www.examplimab.com/prescribing-information/#document" }
      ],
      "sameAs": [
        "https://www.wikidata.org/wiki/Q0000001",
        "https://go.drugbank.com/drugs/DB00000"
      ]
    },
    {
      "@type": "MedicalTherapy",
      "@id": "https://www.examplimab.com/#therapy",
      "name": "Examplimab therapy",
      "drug": { "@id": "https://www.examplimab.com/#drug" },
      "indication": {
        "@type": "ApprovedIndication",
        "name": "[Verbatim indication]",
        "code": { "@type": "MedicalCode", "codeValue": "[ICD-10-CM]", "codingSystem": "ICD-10-CM" }
      },
      "contraindication": [
        { "@type": "MedicalContraindication", "name": "[Verbatim contraindication 1]" }
      ],
      "seriousAdverseOutcome": [
        { "@type": "MedicalEntity", "name": "[Warning and precaution 1]" }
      ],
      "adverseOutcome": [
        { "@type": "MedicalSignOrSymptom", "name": "[Most common adverse reaction 1]" }
      ]
    },
    {
      "@type": "MedicalCondition",
      "@id": "https://www.examplimab.com/#condition",
      "name": "[Condition name]",
      "alternateName": ["[Lay name]", "[Abbreviation]"],
      "possibleTreatment": { "@id": "https://www.examplimab.com/#therapy" },
      "code": { "@type": "MedicalCode", "codeValue": "[ICD-10-CM]", "codingSystem": "ICD-10-CM" },
      "sameAs": "https://www.wikidata.org/wiki/Q0000002"
    },
    {
      "@type": "DigitalDocument",
      "@id": "https://www.examplimab.com/prescribing-information/#document",
      "name": "Examplimab Full Prescribing Information",
      "url": "https://www.examplimab.com/pdf/examplimab-pi.pdf",
      "encodingFormat": "application/pdf",
      "about": { "@id": "https://www.examplimab.com/#drug" },
      "dateModified": "2026-10-01",
      "publisher": { "@id": "https://www.exampla.com/#organization" }
    },
    {
      "@type": "BreadcrumbList",
      "@id": "https://www.examplimab.com/#breadcrumb",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.examplimab.com/" }
      ]
    }
  ]
}
```

### T3. Unbranded disease awareness page (P0) [PAT-AWARE]

No product, no brand, no `possibleTreatment` to a product (R4).

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": ["MedicalWebPage", "HealthTopicContent"],
      "@id": "https://www.learnaboutcondition.com/what-is-condition/#webpage",
      "url": "https://www.learnaboutcondition.com/what-is-condition/",
      "name": "What Is [Condition]? Causes, Symptoms and Diagnosis",
      "inLanguage": "en-US",
      "about": { "@id": "https://www.learnaboutcondition.com/#condition" },
      "mainEntity": { "@id": "https://www.learnaboutcondition.com/#condition" },
      "hasHealthAspect": [
        "https://schema.org/OverviewHealthAspect",
        "https://schema.org/SymptomsHealthAspect",
        "https://schema.org/CausesHealthAspect"
      ],
      "medicalAudience": { "@type": "Patient" },
      "lastReviewed": "2026-11-01",
      "reviewedBy": { "@id": "https://www.learnaboutcondition.com/reviewers/john-roe/#person" },
      "publisher": { "@id": "https://www.exampla.com/#organization" }
    },
    {
      "@type": "MedicalCondition",
      "@id": "https://www.learnaboutcondition.com/#condition",
      "name": "[Condition]",
      "alternateName": "[Lay name]",
      "description": "[Approved overview]",
      "associatedAnatomy": { "@type": "AnatomicalSystem", "name": "[System]" },
      "signOrSymptom": [
        { "@type": "MedicalSymptom", "name": "[Symptom 1]" },
        { "@type": "MedicalSign", "name": "[Sign 1]" }
      ],
      "riskFactor": [
        { "@type": "MedicalRiskFactor", "name": "[Risk factor 1]" }
      ],
      "typicalTest": [
        { "@type": "BloodTest", "name": "[Test]", "code": { "@type": "MedicalCode", "codeValue": "[LOINC]", "codingSystem": "LOINC" } }
      ],
      "possibleTreatment": [
        { "@type": "LifestyleModification", "name": "[Lifestyle change]" },
        { "@type": "DrugClass", "name": "[Drug class, generic]" }
      ],
      "epidemiology": "[Prevalence statement with source cited on page]",
      "code": [
        { "@type": "MedicalCode", "codeValue": "[ICD-10-CM]", "codingSystem": "ICD-10-CM" },
        { "@type": "MedicalCode", "codeValue": "[SNOMED CT]", "codingSystem": "SNOMED CT" }
      ],
      "relevantSpecialty": "https://schema.org/Endocrine",
      "sameAs": [
        "https://www.wikidata.org/wiki/Q0000002",
        "https://medlineplus.gov/[topic].html"
      ]
    }
  ]
}
```

### T4. Clinical trial page (P0) [MED-TRIALS]

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "MedicalWebPage",
      "@id": "https://www.exampla.com/trials/example-1/#webpage",
      "url": "https://www.exampla.com/trials/example-1/",
      "name": "EXAMPLE-1 Phase 3 Trial of ABC-1234 in [Condition]",
      "about": { "@id": "https://www.exampla.com/trials/example-1/#trial" },
      "mainEntity": { "@id": "https://www.exampla.com/trials/example-1/#trial" },
      "medicalAudience": { "@type": "Patient" },
      "dateModified": "2026-11-20"
    },
    {
      "@type": "MedicalTrial",
      "@id": "https://www.exampla.com/trials/example-1/#trial",
      "name": "A Phase 3, Randomized, Double-Blind, Placebo-Controlled Study of ABC-1234 in Adults With [Condition]",
      "alternateName": "EXAMPLE-1",
      "description": "[Brief summary from registry]",
      "trialDesign": [
        "https://schema.org/RandomizedTrial",
        "https://schema.org/DoubleBlindedTrial",
        "https://schema.org/PlaceboControlledTrial",
        "https://schema.org/MultiCenterTrial",
        "https://schema.org/InternationalTrial"
      ],
      "status": "https://schema.org/Recruiting",
      "healthCondition": {
        "@type": "MedicalCondition",
        "name": "[Condition]",
        "code": { "@type": "MedicalCode", "codeValue": "[ICD-10]", "codingSystem": "ICD-10" }
      },
      "studySubject": {
        "@type": "Drug",
        "@id": "https://www.exampla.com/pipeline/abc-1234/#drug",
        "name": "ABC-1234",
        "description": "Investigational. Not approved by any regulatory authority."
      },
      "sponsor": { "@id": "https://www.exampla.com/#organization" },
      "studyLocation": [
        { "@type": "Country", "name": "United States" },
        { "@type": "Country", "name": "Germany" }
      ],
      "identifier": [
        { "@type": "PropertyValue", "propertyID": "NCT", "value": "NCT00000000" },
        { "@type": "PropertyValue", "propertyID": "EU CT", "value": "2026-000000-00-00" }
      ],
      "sameAs": "https://clinicaltrials.gov/study/NCT00000000"
    }
  ]
}
```

### T5. HCP dosing page (P1) [BRAND-HCP]

```json
{
  "@context": "https://schema.org",
  "@type": ["MedicalWebPage", "HealthTopicContent"],
  "@id": "https://www.examplimab.com/hcp/dosing/#webpage",
  "url": "https://www.examplimab.com/hcp/dosing/",
  "name": "Examplimab Dosing and Administration | For Healthcare Professionals",
  "medicalAudience": "https://schema.org/Clinician",
  "hasHealthAspect": "https://schema.org/UsageOrScheduleHealthAspect",
  "about": { "@id": "https://www.examplimab.com/#drug" },
  "lastReviewed": "2026-11-15",
  "citation": {
    "@type": "DigitalDocument",
    "name": "Examplimab Full Prescribing Information, Section 2",
    "url": "https://www.examplimab.com/prescribing-information/#section-2"
  },
  "mainEntity": {
    "@type": "Table",
    "about": "Dose escalation schedule"
  }
}
```

### T6. Medical reviewer ProfilePage + Person (P0) [all BASE-HEALTH sites]

```json
{
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  "@id": "https://www.examplimab.com/reviewers/jane-doe/#profilepage",
  "url": "https://www.examplimab.com/reviewers/jane-doe/",
  "dateModified": "2026-11-01",
  "mainEntity": {
    "@type": "Person",
    "@id": "https://www.examplimab.com/reviewers/jane-doe/#person",
    "name": "Jane Doe",
    "honorificPrefix": "Dr.",
    "honorificSuffix": "MD",
    "jobTitle": "Medical Director, Endocrinology",
    "worksFor": { "@id": "https://www.exampla.com/#organization" },
    "alumniOf": { "@type": "CollegeOrUniversity", "name": "[Medical school]" },
    "hasCredential": {
      "@type": "EducationalOccupationalCredential",
      "credentialCategory": "Board certification",
      "name": "Board Certified in Endocrinology, Diabetes and Metabolism",
      "recognizedBy": { "@type": "Organization", "name": "[Certifying board]" }
    },
    "knowsAbout": ["Obesity", "Type 2 diabetes"],
    "identifier": { "@type": "PropertyValue", "propertyID": "NPI", "value": "[NPI]" },
    "sameAs": ["https://orcid.org/0000-0000-0000-0000"]
  }
}
```

### T7. FAQPage (P1, GEO value only on Google) [BRAND-DTC, any]

```json
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "@id": "https://www.examplimab.com/faq/#webpage",
  "about": { "@id": "https://www.examplimab.com/#drug" },
  "lastReviewed": "2026-11-15",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "What is Examplimab?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "[Approved answer including indication and a pointer to Important Safety Information]"
      }
    },
    {
      "@type": "Question",
      "name": "What are the most common side effects of Examplimab?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "[Verbatim common adverse reactions from approved patient labeling]"
      }
    }
  ]
}
```

### T8. MOA VideoObject with key moments (P1) [BRAND-DTC, BRAND-HCP]

```json
{
  "@context": "https://schema.org",
  "@type": "VideoObject",
  "@id": "https://www.examplimab.com/how-it-works/#video",
  "name": "How Examplimab Works",
  "description": "[Approved description]",
  "thumbnailUrl": "https://www.examplimab.com/video/moa-thumb.jpg",
  "uploadDate": "2026-06-01",
  "duration": "PT2M30S",
  "contentUrl": "https://www.examplimab.com/video/moa.mp4",
  "embedUrl": "https://www.examplimab.com/video/embed/moa",
  "inLanguage": "en-US",
  "regionsAllowed": "US",
  "about": { "@id": "https://www.examplimab.com/#drug" },
  "transcript": "[Full approved transcript including ISI]",
  "hasPart": [
    {
      "@type": "Clip",
      "name": "What happens in [condition]",
      "startOffset": 0,
      "endOffset": 45,
      "url": "https://www.examplimab.com/how-it-works/?t=0"
    },
    {
      "@type": "Clip",
      "name": "Important Safety Information",
      "startOffset": 120,
      "endOffset": 150,
      "url": "https://www.examplimab.com/how-it-works/?t=120"
    }
  ]
}
```

### T9. Injection instructions HowTo (P2) [BRAND-DTC, CONS-DEVICE]

```json
{
  "@context": "https://schema.org",
  "@type": "HowTo",
  "name": "How to Use the Examplimab Pen",
  "about": { "@id": "https://www.examplimab.com/#drug" },
  "isBasedOn": "https://www.examplimab.com/pdf/examplimab-ifu.pdf",
  "supply": [{ "@type": "HowToSupply", "name": "Examplimab prefilled pen" }],
  "step": [
    { "@type": "HowToStep", "position": 1, "name": "Prepare", "text": "[IFU step 1 verbatim]" },
    { "@type": "HowToStep", "position": 2, "name": "Inject", "text": "[IFU step 2 verbatim]" },
    { "@type": "HowToStep", "position": 3, "name": "Dispose", "text": "[IFU step 3 verbatim]" }
  ]
}
```

### T10. HCP webinar Event (P1) [BRAND-HCP, MED-EDU]

```json
{
  "@context": "https://schema.org",
  "@type": "Event",
  "name": "[Webinar title]",
  "startDate": "2027-01-20T18:00:00-05:00",
  "endDate": "2027-01-20T19:00:00-05:00",
  "eventStatus": "https://schema.org/EventScheduled",
  "eventAttendanceMode": "https://schema.org/OnlineEventAttendanceMode",
  "location": { "@type": "VirtualLocation", "url": "https://www.examplimab.com/hcp/webinars/register/" },
  "organizer": { "@id": "https://www.exampla.com/#organization" },
  "performer": { "@type": "Person", "name": "[Speaker], MD" },
  "audience": { "@type": "MedicalAudience", "audienceType": "Healthcare professionals" },
  "isAccessibleForFree": true,
  "about": { "@type": "MedicalCondition", "name": "[Condition]" },
  "description": "[Approved description. This is a promotional program sponsored by Exampla Therapeutics.]"
}
```

### T11. Patient support program Service (P1) [BRAND-ACCESS]

```json
{
  "@context": "https://schema.org",
  "@type": "Service",
  "@id": "https://www.examplimab.com/support/#service",
  "name": "Examplimab Support Program",
  "serviceType": "Patient support program",
  "provider": { "@id": "https://www.exampla.com/#organization" },
  "isRelatedTo": { "@id": "https://www.examplimab.com/#drug" },
  "audience": { "@type": "Patient" },
  "areaServed": { "@type": "Country", "name": "United States" },
  "availableChannel": {
    "@type": "ServiceChannel",
    "servicePhone": { "@type": "ContactPoint", "telephone": "+1-800-000-0002", "contactType": "patient support program" },
    "serviceUrl": "https://www.examplimab.com/support/"
  },
  "termsOfService": "https://www.examplimab.com/support/terms/",
  "description": "[Approved program description and eligibility]"
}
```

### T12. Newsroom NewsArticle (P1) [CORP-NEWS]

```json
{
  "@context": "https://schema.org",
  "@type": "NewsArticle",
  "headline": "Exampla Announces Positive Topline Results From Phase 3 EXAMPLE-1 Trial",
  "datePublished": "2026-11-10T07:00:00-05:00",
  "dateModified": "2026-11-10T07:00:00-05:00",
  "dateline": "BOSTON",
  "author": { "@id": "https://www.exampla.com/#organization" },
  "publisher": { "@id": "https://www.exampla.com/#organization" },
  "image": "https://www.exampla.com/news/example-1-hero.jpg",
  "about": [
    { "@id": "https://www.exampla.com/trials/example-1/#trial" },
    { "@id": "https://www.exampla.com/pipeline/abc-1234/#drug" }
  ],
  "mainEntityOfPage": "https://www.exampla.com/news/example-1-topline/"
}
```

### T13. Pipeline ItemList (P1) [CORP-SCIENCE]

```json
{
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  "@id": "https://www.exampla.com/pipeline/#webpage",
  "name": "Exampla Pipeline",
  "dateModified": "2026-11-10",
  "mainEntity": {
    "@type": "ItemList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "item": {
          "@type": "MedicalTrial",
          "name": "ABC-1234 in [Condition], Phase 3",
          "studySubject": { "@id": "https://www.exampla.com/pipeline/abc-1234/#drug" },
          "healthCondition": { "@type": "MedicalCondition", "name": "[Condition]" },
          "status": "https://schema.org/Recruiting",
          "sponsor": { "@id": "https://www.exampla.com/#organization" }
        }
      }
    ]
  }
}
```

### T14. MedicalDevice page (P0 for MedTech) [CONS-DEVICE]

```json
{
  "@context": "https://schema.org",
  "@type": "MedicalDevice",
  "@id": "https://www.examplamed.com/device/#device",
  "name": "ExamplaSense Continuous Monitor",
  "description": "[Cleared intended use statement]",
  "indication": { "@type": "MedicalIndication", "name": "[Cleared indication]" },
  "contraindication": "[Verbatim contraindications]",
  "adverseOutcome": { "@type": "MedicalEntity", "name": "[Adverse event]" },
  "legalStatus": "FDA 510(k) cleared",
  "recognizingAuthority": { "@type": "GovernmentOrganization", "name": "U.S. Food and Drug Administration" },
  "identifier": [
    { "@type": "PropertyValue", "propertyID": "510(k)", "value": "K000000" },
    { "@type": "PropertyValue", "propertyID": "UDI-DI", "value": "[UDI-DI]" }
  ],
  "code": { "@type": "MedicalCode", "codeValue": "[GMDN term code]", "codingSystem": "GMDN" },
  "manufacturer": { "@id": "https://www.examplamed.com/#organization" }
}
```

Note: `manufacturer` is a Product property. If you need it on a device, add `"additionalType": "https://schema.org/Product"` or use `"@type": ["MedicalDevice", "Product"]`.

### T15. OTC product with Offer (P0 for OTC) [CONS-OTC]

```json
{
  "@context": "https://schema.org",
  "@type": "Drug",
  "name": "ExamplaRelief (examplofen) 200 mg tablets",
  "prescriptionStatus": "https://schema.org/OTC",
  "activeIngredient": "examplofen 200 mg",
  "description": "[Drug Facts Uses section]",
  "warning": "[Drug Facts Warnings section]",
  "doseSchedule": { "@type": "RecommendedDoseSchedule", "doseValue": 1, "doseUnit": "tablet", "frequency": "[Drug Facts Directions]" },
  "brand": { "@type": "Brand", "name": "ExamplaRelief" },
  "gtin13": "0000000000000",
  "image": "https://www.examplarelief.com/img/pack.jpg",
  "offers": {
    "@type": "Offer",
    "price": "9.99",
    "priceCurrency": "USD",
    "availability": "https://schema.org/InStock",
    "url": "https://www.examplarelief.com/buy/"
  }
}
```

### T16. Unbranded condition page with risk calculator (P2) [PAT-TOOLS]

```json
{
  "@context": "https://schema.org",
  "@type": ["WebApplication", "MedicalRiskCalculator"],
  "name": "[Condition] Risk Check",
  "applicationCategory": "HealthApplication",
  "operatingSystem": "Any",
  "estimatesRiskOf": { "@type": "MedicalCondition", "name": "[Condition]" },
  "includedRiskFactor": [
    { "@type": "MedicalRiskFactor", "name": "Age" },
    { "@type": "MedicalRiskFactor", "name": "Family history" }
  ],
  "isAccessibleForFree": true
}
```

### T17. Corporate About page with leadership and affiliates (CORP-GLOBAL)

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "AboutPage",
      "@id": "https://www.exampla.com/about/#webpage",
      "url": "https://www.exampla.com/about/",
      "name": "About Exampla Therapeutics",
      "inLanguage": "en-US",
      "isPartOf": { "@id": "https://www.exampla.com/#website" },
      "about": { "@id": "https://www.exampla.com/#organization" },
      "mainEntity": { "@id": "https://www.exampla.com/#organization" }
    },
    {
      "@type": ["Corporation", "MedicalOrganization"],
      "@id": "https://www.exampla.com/#organization",
      "name": "Exampla Therapeutics",
      "employee": [
        { "@id": "https://www.exampla.com/leadership/alex-sample/#person" }
      ],
      "subOrganization": [
        { "@id": "https://www.exampla.de/#organization" }
      ],
      "brand": [
        { "@id": "https://www.examplimab.com/#brand" }
      ]
    },
    {
      "@type": "Person",
      "@id": "https://www.exampla.com/leadership/alex-sample/#person",
      "name": "Alex Sample",
      "jobTitle": "Chief Executive Officer",
      "worksFor": { "@id": "https://www.exampla.com/#organization" },
      "url": "https://www.exampla.com/leadership/alex-sample/",
      "sameAs": ["https://www.linkedin.com/in/alex-sample-example"]
    },
    {
      "@type": "MedicalOrganization",
      "@id": "https://www.exampla.de/#organization",
      "name": "Exampla Therapeutics GmbH",
      "legalName": "Exampla Therapeutics GmbH",
      "url": "https://www.exampla.de/",
      "parentOrganization": { "@id": "https://www.exampla.com/#organization" },
      "areaServed": { "@type": "Country", "name": "Germany" },
      "address": {
        "@type": "PostalAddress",
        "addressLocality": "Berlin",
        "addressCountry": "DE"
      }
    },
    {
      "@type": "Brand",
      "@id": "https://www.examplimab.com/#brand",
      "name": "Examplimab"
    }
  ]
}
```

### T18. Medical information standard response page (MED-INFO)

Public, non-promotional, on-label response. Off-label responses stay gated and `noindex` (RULE-OFFLABEL-SRD).

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "MedicalWebPage",
      "@id": "https://medinfo.exampla.com/examplimab/storage/#webpage",
      "url": "https://medinfo.exampla.com/examplimab/storage/",
      "name": "Examplimab: Storage and Stability (Standard Response)",
      "inLanguage": "en-US",
      "isPartOf": { "@id": "https://medinfo.exampla.com/#website" },
      "medicalAudience": "https://schema.org/Clinician",
      "about": { "@id": "https://www.exampla.com/medicines/examplimab/#drug" },
      "mainEntity": { "@id": "https://medinfo.exampla.com/examplimab/storage/#srd" },
      "lastReviewed": "2026-12-01",
      "reviewedBy": { "@type": "Organization", "name": "Exampla Medical Information" },
      "publisher": { "@id": "https://www.exampla.com/#organization" }
    },
    {
      "@type": "DigitalDocument",
      "@id": "https://medinfo.exampla.com/examplimab/storage/#srd",
      "name": "Standard Response: Examplimab Storage and Stability",
      "about": { "@id": "https://www.exampla.com/medicines/examplimab/#drug" },
      "audience": { "@type": "MedicalAudience", "audienceType": "Healthcare professionals" },
      "dateModified": "2026-12-01",
      "citation": [
        {
          "@type": "DigitalDocument",
          "name": "Examplimab Full Prescribing Information, Section 16",
          "url": "https://www.examplimab.com/prescribing-information/#section-16"
        },
        {
          "@type": "MedicalScholarlyArticle",
          "name": "[Citation title]",
          "identifier": { "@type": "PropertyValue", "propertyID": "DOI", "value": "10.0000/example" }
        }
      ]
    },
    {
      "@type": "Drug",
      "@id": "https://www.exampla.com/medicines/examplimab/#drug",
      "name": "Examplimab (examplitide)",
      "nonProprietaryName": "examplitide",
      "manufacturer": { "@id": "https://www.exampla.com/#organization" },
      "prescribingInfo": "https://www.examplimab.com/prescribing-information/"
    },
    {
      "@type": "ContactPoint",
      "@id": "https://medinfo.exampla.com/#medinfo-contact",
      "contactType": "medical information",
      "telephone": "+1-800-000-0000",
      "url": "https://medinfo.exampla.com/request/",
      "areaServed": "US"
    }
  ]
}
```

### T19. Hospital clinical service page (PROV-SYSTEM)

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "MedicalWebPage",
      "@id": "https://www.examplehospital.org/services/infusion/#webpage",
      "url": "https://www.examplehospital.org/services/infusion/",
      "name": "Infusion Therapy Center",
      "inLanguage": "en-US",
      "about": { "@id": "https://www.examplehospital.org/services/infusion/#therapy" },
      "medicalAudience": { "@type": "Patient" },
      "lastReviewed": "2026-10-01",
      "reviewedBy": { "@id": "https://www.examplehospital.org/doctors/sam-example/#physician" }
    },
    {
      "@type": "MedicalTherapy",
      "@id": "https://www.examplehospital.org/services/infusion/#therapy",
      "name": "Infusion therapy"
    },
    {
      "@type": "Hospital",
      "@id": "https://www.examplehospital.org/#hospital",
      "name": "Example General Hospital",
      "url": "https://www.examplehospital.org/",
      "telephone": "+1-555-000-0000",
      "address": {
        "@type": "PostalAddress",
        "streetAddress": "1 Example Avenue",
        "addressLocality": "Springfield",
        "addressRegion": "IL",
        "postalCode": "62700",
        "addressCountry": "US"
      },
      "geo": { "@type": "GeoCoordinates", "latitude": 39.78, "longitude": -89.65 },
      "medicalSpecialty": ["https://schema.org/Oncologic", "https://schema.org/Rheumatologic"],
      "availableService": { "@id": "https://www.examplehospital.org/services/infusion/#therapy" },
      "department": {
        "@type": "MedicalClinic",
        "@id": "https://www.examplehospital.org/services/infusion/#clinic",
        "name": "Example General Infusion Center",
        "telephone": "+1-555-000-0001",
        "openingHoursSpecification": {
          "@type": "OpeningHoursSpecification",
          "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
          "opens": "07:00",
          "closes": "18:00"
        }
      }
    },
    {
      "@type": "IndividualPhysician",
      "@id": "https://www.examplehospital.org/doctors/sam-example/#physician",
      "name": "Sam Example, MD",
      "medicalSpecialty": "https://schema.org/Oncologic",
      "usNPI": "[NPI]",
      "hospitalAffiliation": { "@id": "https://www.examplehospital.org/#hospital" },
      "practicesAt": { "@id": "https://www.examplehospital.org/services/infusion/#clinic" }
    }
  ]
}
```

### T20. Country affiliate public product information page (BRAND-PUBLIC-INFO)

Non-promotional. Facts limited to the regulator-approved SmPC and package leaflet.

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "MedicalWebPage",
      "@id": "https://www.exampla.de/arzneimittel/examplimab/#webpage",
      "url": "https://www.exampla.de/arzneimittel/examplimab/",
      "name": "Examplimab: Fachinformation und Gebrauchsinformation",
      "inLanguage": "de-DE",
      "about": { "@id": "https://www.exampla.de/arzneimittel/examplimab/#drug" },
      "mainEntity": { "@id": "https://www.exampla.de/arzneimittel/examplimab/#drug" },
      "publisher": { "@id": "https://www.exampla.de/#organization" },
      "lastReviewed": "2026-11-01"
    },
    {
      "@type": "Drug",
      "@id": "https://www.exampla.de/arzneimittel/examplimab/#drug",
      "name": "Examplimab",
      "nonProprietaryName": "examplitide",
      "prescriptionStatus": "https://schema.org/PrescriptionOnly",
      "prescribingInfo": "https://www.exampla.de/pdf/examplimab-fachinformation.pdf",
      "legalStatus": {
        "@type": "DrugLegalStatus",
        "name": "Zugelassen in der EU (zentrales Verfahren)",
        "applicableLocation": { "@type": "Country", "name": "Germany" }
      },
      "recognizingAuthority": { "@type": "GovernmentOrganization", "name": "European Medicines Agency" },
      "identifier": { "@type": "PropertyValue", "propertyID": "EMA Product Number", "value": "EMEA/H/C/000000" },
      "manufacturer": { "@id": "https://www.exampla.de/#organization" }
    }
  ]
}
```

---

## Part 26. Validation, QA and Governance

### 26.1 Tools

| Tool | Purpose |
|---|---|
| Schema Markup Validator (validator.schema.org) | Vocabulary validity for all types including health-lifesci |
| Google Rich Results Test | Eligibility for Google features only (FAQ support removed June 2026) |
| Google Search Console | Enhancement reports, indexing, crawl stats |
| Bing Webmaster Tools | Bing indexing, IndexNow, AI performance reporting where available |
| Crawlers (Screaming Frog, Sitebulb, Lumar) | Sitewide schema extraction, render comparison (raw vs rendered HTML) |
| JSON linting | Syntax |
| Log analysis | AI crawler access |

### 26.2 Pre-launch checklist

| # | Check | Pass criteria |
|---|---|---|
| Q1 | JSON valid | Parses without error |
| Q2 | Vocabulary valid | Zero errors in validator.schema.org |
| Q3 | Visible parity | Every schema value appears on the page |
| Q4 | Label parity | Indication, warnings, dosing match current PI/SmPC verbatim |
| Q5 | Fair balance | Any benefit node has matching risk nodes on the same page |
| Q6 | Branded/unbranded separation | No product entities on unbranded pages |
| Q7 | Market scope | No US label content on non-US pages and vice versa |
| Q8 | `@id` consistency | Same entity, same `@id` across the site |
| Q9 | `sameAs` accuracy | Each link resolves and describes the exact entity |
| Q10 | Dates | `dateModified`, `lastReviewed` match visible dates |
| Q11 | Server-rendered | JSON-LD present in raw HTML (view-source) |
| Q12 | No forbidden types | No `Review`/`AggregateRating` on Rx `Drug` |
| Q13 | Investigational labeling | Pipeline drugs clearly marked investigational |
| Q14 | MLR approval | Schema included in the MLR submission package with job code |
| Q15 | AE pathway | `ContactPoint` adverse event reporting present sitewide |

### 26.3 Governance model

| Element | Standard |
|---|---|
| Source of truth | Schema generated from the CMS fields that hold approved copy, not hand-typed |
| MLR | Schema reviewed as part of the page; changes to schema alone still need review |
| Label change SLA | Schema updated in the same release as label copy |
| Ownership | SEO/GEO owns structure; Medical/Regulatory owns values |
| Versioning | Schema templates in version control with change log |
| Audit cadence | Quarterly crawl audit; monthly on high-traffic brands |
| Monitoring | Alert on Search Console structured data errors and on drops in AI crawler access |

---

## Part 27. Anti-Patterns (Do Not Ship)

| # | Anti-pattern | Risk |
|---|---|---|
| X1 | `indication` property directly on `Drug` | Not defined on `Drug`; invalid. Use the therapy wrapper. |
| X2 | `possibleTreatment` linking a condition to an unapproved use of your drug | Off-label promotion |
| X3 | Brand `Drug` node on unbranded disease awareness pages | Converts help-seeking content into promotion |
| X4 | Star ratings or reviews on Rx products | Promotional and pharmacovigilance risk |
| X5 | Schema-only claims (in JSON-LD but not on page) | Google spam policy violation and MLR breach |
| X6 | Indication without safety in the same graph | Fair balance failure |
| X7 | JSON-LD injected only via tag manager | Invisible to many AI crawlers |
| X8 | Using `aspect` | Superseded; use `HealthTopicContent` + `hasHealthAspect` |
| X9 | Using a `phase` property on `MedicalTrial` | Not in current vocabulary |
| X10 | `pregnancyCategory` letter values for post-PLLR US labels | Misrepresents the current label |
| X11 | Marking every page `MedicalWebPage` (careers, legal, cookie policy) | Dilutes the signal |
| X12 | Promising FAQ or HowTo rich results to stakeholders | Both removed from Google |
| X13 | `sameAs` to a Wikipedia page for a different entity (molecule vs brand vs company) | Entity confusion in Knowledge Graph and LLMs |
| X14 | Different indication wording across schema, page, PI, press release | Inconsistent facts reduce AI answer accuracy |
| X15 | One global page serving US and EU label content | Regulatory breach and hreflang failure |
| X16 | Blocking AI search crawlers at the CDN by default | Brand absent from AI answers; third parties define the narrative |
| X17 | Hiding ISI behind JS-only drawers or images | Safety content not parsed; fair balance lost in AI summaries |
| X18 | Physician type for an individual doctor | Since v24, use `IndividualPhysician` |
| X19 | Fabricated or placeholder identifiers (NDC, NCT, RxCUI) | Wrong entity resolution; regulatory exposure |
| X20 | Patient testimonials without visible disclosure | FTC/regulatory risk |
| X21 | Choosing schema by site category instead of page intent (e.g. `MedicalWebPage` on a medical information portal homepage or a careers page) | Wrong `mainEntity`, diluted medical signal |
| X22 | Using generic `MedicalStudy` when the design is known | Use `MedicalTrial` (interventional) or `MedicalObservationalStudy` (observational) |
| X23 | Redefining the same product's facts on every domain | Conflicting facts; reference the owning `@id` with a stub instead (Part 6) |
| X24 | Publishing off-label standard responses to public crawlers | Turns reactive medical information into promotion |
| X25 | One schema profile for all markets | US label facts leak into non-US pages |
| X26 | Applying a BRAND profile to a corporate product listing without ISI | Product claims without fair balance on a corporate page |
| X27 | Treating hospitals, publishers and manufacturer medical sites as one "medical website" class | Wrong entities, wrong validation, wrong approver |

---

## Part 28. Change Log and Sources

### 28.1 Change log

| Date | Version | Change |
|---|---|---|
| 2026-12-02 | 1.0 | Initial library. Baseline Schema.org v30.1, Google documentation December 2026. |
| 2026-12-17 | 1.1 | Added site classification layer: website taxonomy (7 families, 30 archetypes, 8 dimensions), site family comparison, schema profiles and rule library with orchestrator config, page intent taxonomy and selection pipeline, cross-site `@id` ownership. Added templates T17 to T20 and archetype tags on all templates, archetype column in the mapping matrix, principles 9 to 12, anti-patterns X21 to X27. Parts 2 onward renumbered (old Part 2 is now Part 7). |

### 28.2 Primary sources to monitor

| Source | What to watch |
|---|---|
| schema.org/docs/releases.html | Vocabulary releases, new or superseded terms |
| schema.org health-lifesci area pages | Medical type changes |
| developers.google.com/search/updates | Rich result additions and removals |
| developers.google.com/search/docs/appearance/structured-data/search-gallery | Current supported features |
| Google Search Central Blog | Deprecation announcements |
| Bing Webmaster Blog | Bing and Copilot changes |
| OpenAI, Anthropic, Perplexity crawler documentation | User-agent changes |
| FDA OPDP / EMA / MHRA guidance | Promotional rules that affect what can be marked up |
| DailyMed / EMA EPAR | Label versions for parity checks |
| ClinicalTrials.gov / CTIS | Trial status sync |
