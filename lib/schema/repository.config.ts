// Pharma Schema Repository: the ONE rule source.
// Source: docs/pharma-medical-schema-library.md (Pharma & Medical Schema Library), with the skill
// .claude/skills/pharma-schema-repository/SKILL.md. Generator, validator, audit and UI import from here and
// never redefine these lists. Library references: Part 1.2 guardrails (R1–R11), Part 21 page-type mapping,
// A2 ContactPoint, C2 Drug Therapy Wrapper (MedicalTherapy), H2 FAQPage, H7 DigitalDocument.

export type FieldKind = 'text' | 'url' | 'date' | 'gated' | `enum:${'prescriptionStatus' | 'audienceType' | 'status' | 'trialDesign'}`;
export type Field = { prop: string; kind: FieldKind };

/** Repository groups: [key, label, description, types]. 37 types. */
export const REPO_GROUPS: ReadonlyArray<readonly [string, string, string, readonly string[]]> = [
  ['medicine', 'Product & drug identity', 'Branded medicine pages, product overviews and prescribing information.', ['Drug', 'DrugClass', 'DrugStrength', 'Substance', 'DigitalDocument']],
  ['dosing', 'Dosing, indications & safety', 'Label-backed prescribing, administration and important safety information.', ['MedicalTherapy', 'DoseSchedule', 'ApprovedIndication', 'DrugLegalStatus', 'MedicalContraindication']],
  ['disease', 'Disease education & diagnostics', 'Condition overviews, symptoms, risk factors and diagnostic testing.', ['MedicalCondition', 'MedicalSignOrSymptom', 'MedicalRiskFactor', 'MedicalTest', 'DiagnosticProcedure']],
  ['evidence', 'Clinical trials & evidence', 'Trial pages, study results, research publications and guidelines.', ['MedicalTrial', 'MedicalObservationalStudy', 'MedicalScholarlyArticle', 'MedicalGuideline', 'Dataset']],
  ['content', 'HCP & patient content', 'Medical resources, visible FAQs, media and audience information.', ['MedicalWebPage', 'MedicalAudience', 'FAQPage', 'VideoObject']],
  ['providers', 'Organizations, clinicians & reviewers', 'Company identity, medical reviewers and healthcare provider listings.', ['Organization', 'Person', 'MedicalOrganization', 'MedicalClinic', 'Physician']],
  ['access', 'Savings & patient access', 'Savings program pages and documented cost information.', ['WebPage', 'Service', 'DrugCost', 'ContactPoint']],
  ['site', 'Website structure & navigation', 'Connect page and site identity, sections and visible navigation.', ['WebSite', 'BreadcrumbList', 'CollectionPage', 'AboutPage']],
];
export const REPO_TYPES = new Set(REPO_GROUPS.flatMap((g) => g[3]));
export const repoGroupOf = (t: string) => REPO_GROUPS.find((g) => g[3].includes(t))?.[1] ?? null;

/** Whole entity needs MLR sign-off. */
export const APPROVAL_TYPES = new Set(['DoseSchedule', 'ApprovedIndication', 'DrugLegalStatus', 'MedicalContraindication', 'DrugCost']);

/** Required properties. Types not listed require `name`. */
export const REQUIRED: Record<string, readonly string[]> = {
  Drug: ['name', 'nonProprietaryName', 'activeIngredient'],
  DrugStrength: ['strengthValue', 'strengthUnit'],
  DrugClass: ['name'], Substance: ['name'], ApprovedIndication: ['name'], DrugLegalStatus: ['name'], MedicalContraindication: ['name'],
  DoseSchedule: ['doseValue', 'doseUnit'],
  MedicalCondition: ['name'], MedicalSignOrSymptom: ['name'], MedicalRiskFactor: ['name'], MedicalTest: ['name'], DiagnosticProcedure: ['name'], MedicalGuideline: ['name'],
  MedicalTrial: ['name', 'identifier', 'status'],
  MedicalObservationalStudy: ['name', 'status'], MedicalStudy: ['name', 'status'],
  MedicalScholarlyArticle: ['headline'], Article: ['headline'],
  Dataset: ['name', 'description'],
  MedicalWebPage: ['name', 'url'], WebPage: ['name', 'url'], FAQPage: ['name', 'url'], CollectionPage: ['name', 'url'], AboutPage: ['name', 'url'], WebSite: ['name', 'url'], Organization: ['name', 'url'],
  MedicalAudience: ['audienceType'],
  VideoObject: ['name', 'thumbnailUrl', 'uploadDate'],
  Person: ['name'], MedicalOrganization: ['name'], MedicalClinic: ['name'], Physician: ['name'], HowTo: ['name'],
  DrugCost: ['costCategory', 'costCurrency'],
  ContactPoint: ['contactType', 'telephone'],
  MedicalTherapy: ['name'], DigitalDocument: ['name', 'url'], Service: ['name', 'serviceType'],
  BreadcrumbList: ['itemListElement'],
};
export const requiredFor = (t: string): readonly string[] => REQUIRED[t] ?? ['name'];

/** Gated medical properties: empty without an approved source; MLR review with one. */
export const GATED = new Set([
  'doseSchedule', 'warning', 'legalStatus', 'clinicalPharmacology', 'mechanismOfAction', 'pregnancyCategory',
  'pregnancyWarning', 'breastfeedingWarning', 'foodWarning', 'alcoholWarning', 'overdosage', 'interactingDrug',
  'contraindication', 'adverseOutcome', 'seriousAdverseOutcome', 'indication', 'maximumIntake',
  'possibleTreatment', 'drug', 'cost', 'costPerUnit', 'labelDetails',
]);
/** `drug` on DrugClass only lists class members, so it is not gated there. */
export const isGated = (type: string, prop: string) => GATED.has(prop) && !(prop === 'drug' && type === 'DrugClass');

export const ENUMS = {
  prescriptionStatus: ['PrescriptionOnly', 'OTC'],
  audienceType: ['Patient', 'Clinician', 'MedicalResearcher'],
  status: ['ActiveNotRecruiting', 'Completed', 'EnrollingByInvitation', 'NotYetRecruiting', 'Recruiting', 'ResultsAvailable', 'ResultsNotAvailable', 'Suspended', 'Terminated', 'Withdrawn'],
  trialDesign: ['DoubleBlindedTrial', 'InternationalTrial', 'MultiCenterTrial', 'OpenTrial', 'PlaceboControlledTrial', 'RandomizedTrial', 'SingleBlindedTrial', 'SingleCenterTrial', 'TripleBlindedTrial'],
} as const;

/** Promotional, comparative or absolute claim (critical, blocks). */
// `100%` sits outside the trailing \b: after '%' there is no word boundary (prototype bug).
export const CLAIM_RE = /\b(?:(?:cure[sd]?|guarantee[sd]?|safest|safer|best|miracle|no side effects|works faster|better than|risk[- ]free|proven to)\b|100%)/i;
/** Approval / indication statements: claims about regulatory status or use, routed to MLR (not auto-removed). */
export const APPROVAL_CLAIM_RE = /\b(?:(?:fda|ema|mhra)[- ]approved|approved (?:to treat|for (?:the treatment|use|certain|people|patients|adults|children))|indicated (?:for|to|in)|approved by the (?:fda|ema|mhra))\b/i;
/** Properties whose Schema.org range is an entity, where a sentence of plain text is the wrong value type. */
export const ENTITY_RANGE: Record<string, string> = { geographicArea: 'AdministrativeArea', healthCondition: 'MedicalCondition', funder: 'Organization', sponsor: 'Organization' };
/** Disease names: a `description` naming one the page does not name is a possible off-label statement. */
export const DISEASE_RE = /\b(blood pressure|hypertension|diabetes|cancer|heart failure|obesity|alzheimer'?s?|asthma|depression|stroke prevention|heart attack)\b/i;

/** Condition names used to detect condition pages and MedicalCondition evidence (titles, URLs, headings). */
export const CONDITION_RE = /\b(high (?:bad )?(?:ldl[- ]?c? )?cholesterol|(?:high )?ldl[- ]?c(?:holesterol)?|hyperlipidemia|hypercholesterolemia|(?:high )?blood pressure|hypertension|(?:type [12] )?diabetes|heart failure|atrial fibrillation|obesity|alzheimer'?s(?: disease)?|asthma|copd|psoriasis|(?:rheumatoid |psoriatic )?arthritis|crohn'?s disease|ulcerative colitis|multiple sclerosis|migraine|depression|schizophrenia|hiv|hepatitis [bc]|melanoma|(?:non-small cell |small cell )?lung cancer|(?:triple-negative )?breast cancer|(?:urothelial |bladder |non-muscle invasive bladder )cancer|bladder cancer|(?:colorectal|gastric|cervical|endometrial|esophageal|head and neck|kidney|liver|ovarian|prostate|renal cell|skin) cancer|(?:hodgkin|non-hodgkin) lymphoma|lymphoma|leukemia|myeloma|carcinoma|primary biliary cholangitis|primary sclerosing cholangitis|\bpbc\b|nonalcoholic steatohepatitis|\bnash\b|\bmash\b|chronic kidney disease|atopic dermatitis|hemophilia [ab]?|sickle cell disease|cystic fibrosis|spinal muscular atrophy)\b/i;

/** Page types where Product/Offer schema is a critical pharma finding (prescription-medicine pages). */
export const RX_PAGE_TYPES = new Set(['Branded medicine', 'Prescribing information', 'Safety information', 'HCP resource', 'Savings / access']);

/** Google rich-result eligibility: reported separately, never part of the diagnostic score. */
export const GOOGLE: Record<string, { feature: string; required: readonly string[]; recommended: readonly string[]; note?: string }> = {
  Article: { feature: 'Article', required: [], recommended: ['headline', 'image', 'datePublished', 'author'] },
  BlogPosting: { feature: 'Article', required: [], recommended: ['headline', 'image', 'datePublished', 'author'] },
  NewsArticle: { feature: 'Article', required: [], recommended: ['headline', 'image', 'datePublished', 'author'] },
  VideoObject: { feature: 'Video', required: ['name', 'thumbnailUrl', 'uploadDate'], recommended: ['description', 'duration', 'contentUrl', 'embedUrl'] },
  BreadcrumbList: { feature: 'Breadcrumb', required: ['itemListElement'], recommended: [] },
  FAQPage: { feature: 'FAQ (restricted)', required: ['mainEntity'], recommended: [], note: 'Shown only for well-known, authoritative government and health websites.' },
  Organization: { feature: 'Organization', required: [], recommended: ['logo', 'url', 'name', 'sameAs'] },
  Product: { feature: 'Product snippets', required: ['name'], recommended: ['offers', 'review', 'aggregateRating'], note: 'Prescription medicines are not appropriate for commercial product schema.' },
  WebSite: { feature: 'Site name', required: ['name', 'url'], recommended: ['alternateName'], note: 'Google reads the site name from WebSite schema on the homepage.' },
  HowTo: { feature: 'HowTo (retired)', required: [], recommended: [], note: 'Google no longer shows HowTo rich results.' },
};
export const NO_GOOGLE_FEATURE_RE = /^(Drug|Medical|DrugStrength|DrugClass|DrugCost|Hospital|Physician)/;

/** Generator fields per type (required first, then recommended; gated marked). */
const f = (prop: string, kind: FieldKind = 'text'): Field => ({ prop, kind });
export const FIELDS: Record<string, readonly Field[]> = {
  MedicalWebPage: [f('name'), f('url', 'url'), f('inLanguage'), f('medicalAudience', 'enum:audienceType'), f('lastReviewed', 'date'), f('reviewedBy')],
  WebPage: [f('name'), f('url', 'url'), f('inLanguage')], AboutPage: [f('name'), f('url', 'url'), f('inLanguage')], CollectionPage: [f('name'), f('url', 'url'), f('inLanguage')], FAQPage: [f('name'), f('url', 'url'), f('inLanguage')],
  Drug: [f('name'), f('proprietaryName'), f('nonProprietaryName'), f('activeIngredient'), f('dosageForm'), f('administrationRoute'), f('prescriptionStatus', 'enum:prescriptionStatus'), f('description', 'gated'), f('doseSchedule', 'gated'), f('warning', 'gated'), f('legalStatus', 'gated')],
  // Drug.description holds the approved use word for word (Restricted, rule categories): Drug has no `indication`.
  Brand: [f('name')],
  DrugStrength: [f('strengthValue'), f('strengthUnit')],
  DrugClass: [f('name')], Substance: [f('name'), f('activeIngredient')],
  DoseSchedule: [f('doseValue', 'gated'), f('doseUnit', 'gated'), f('frequency', 'gated'), f('targetPopulation', 'gated')],
  ApprovedIndication: [f('name', 'gated')], DrugLegalStatus: [f('name', 'gated'), f('applicableLocation')], MedicalContraindication: [f('name', 'gated')],
  MedicalCondition: [f('name'), f('alternateName'), f('riskFactor'), f('typicalTest'), f('signOrSymptom'), f('possibleTreatment', 'gated')],
  MedicalSignOrSymptom: [f('name')], MedicalRiskFactor: [f('name')], MedicalTest: [f('name'), f('usedToDiagnose')], DiagnosticProcedure: [f('name'), f('procedureType')],
  // No `phase`: not a Schema.org property (Not allowed); the phase goes in the name.
  MedicalTrial: [f('name'), f('identifier'), f('trialDesign', 'enum:trialDesign'), f('status', 'enum:status'), f('healthCondition'), f('sponsor')],
  MedicalStudy: [f('name'), f('identifier'), f('status', 'enum:status'), f('healthCondition'), f('sponsor')],
  MedicalObservationalStudy: [f('name'), f('status', 'enum:status'), f('healthCondition'), f('sponsor')],
  MedicalScholarlyArticle: [f('headline'), f('datePublished', 'date'), f('author'), f('publicationType')],
  Article: [f('headline'), f('datePublished', 'date'), f('author')],
  MedicalGuideline: [f('name'), f('guidelineDate', 'date'), f('evidenceLevel', 'gated')],
  // Library C2: the therapy wrapper carries benefit and risk together (fair balance, R2). All medical values gated.
  // No `indication`: not a property of MedicalTherapy in Schema.org (Not allowed). The approved use is Drug.description.
  MedicalTherapy: [f('name'), f('contraindication', 'gated'), f('seriousAdverseOutcome', 'gated'), f('adverseOutcome', 'gated')],
  DigitalDocument: [f('name'), f('url', 'url'), f('encodingFormat')],
  Service: [f('name'), f('serviceType'), f('url', 'url')],
  Dataset: [f('name'), f('description'), f('url', 'url')],
  MedicalAudience: [f('audienceType', 'enum:audienceType')],
  VideoObject: [f('name'), f('description'), f('thumbnailUrl', 'url'), f('uploadDate', 'date'), f('duration'), f('contentUrl', 'url'), f('embedUrl', 'url')],
  Organization: [f('name'), f('legalName'), f('url', 'url'), f('logo', 'url'), f('sameAs', 'url')],
  WebSite: [f('name'), f('url', 'url')],
  Person: [f('name'), f('jobTitle')],
  MedicalOrganization: [f('name'), f('address'), f('telephone'), f('medicalSpecialty')], MedicalClinic: [f('name'), f('address'), f('telephone'), f('medicalSpecialty')], Physician: [f('name'), f('address'), f('medicalSpecialty')],
  DrugCost: [f('costCategory'), f('costCurrency'), f('costPerUnit', 'gated')],
  ContactPoint: [f('contactType'), f('telephone'), f('url', 'url'), f('areaServed')],
  HowTo: [f('name')],
  BreadcrumbList: [], // built from the visible breadcrumb trail
};
export const fieldsFor = (t: string): readonly Field[] => FIELDS[t] ?? [f('name'), f('description')];

export const PAGE_NODE_TYPES = ['MedicalWebPage', 'WebPage', 'AboutPage', 'CollectionPage', 'FAQPage'] as const;
export const isPageType = (t: string) => (PAGE_NODE_TYPES as readonly string[]).includes(t);
/** Site-wide entities: counted once per domain in schema health. */
export const SITE_TYPES = ['Organization', 'WebSite'];

/** Short guidance shown in the Repository page and generator. */
export const GUIDANCE: Record<string, string> = {
  Drug: 'A specific medicine is the main subject; identity must be explicit.',
  DrugStrength: 'A verified strength and unit are stated. A strength is not a dosing instruction.',
  ApprovedIndication: 'Explicit approval for the configured market. A trial alone is insufficient.',
  MedicalContraindication: 'Explicitly stated, not inferred from an adverse event.',
  MedicalCondition: 'Substantively described, not just mentioned. Never infer a diagnosis.',
  MedicalTrial: 'One specific trial with identifier and status. No efficacy or approval claims.',
  MedicalScholarlyArticle: 'An actual article, not a promotional summary of one.',
  FAQPage: 'Questions and answers exactly as visible on the page.',
  MedicalOrganization: 'Care providers, not the manufacturer (use Organization).',
  Physician: 'Care providers, not the manufacturer (use Organization).',
  Organization: 'One consistent company entity (one @id, one name).',
  MedicalWebPage: 'Signals medical purpose, audience and review status.',
  VideoObject: 'Describe the video; Google requires name, thumbnailUrl and uploadDate.',
  BreadcrumbList: 'Built from the visible breadcrumb trail, never from the URL alone.',
  WebPage: 'Savings or access programmes are a WebPage, never Product/Offer.',
  MedicalTherapy: 'Library C2 wrapper: links the Drug to its indication and risks (fair balance). Every medical value needs MLR approval.',
  DigitalDocument: 'Library H7: the Prescribing Information, Medication Guide or IFU linked from the page, about the Drug.',
  Service: 'Library Part 21: savings or patient-support programme, provided by the Organization. Never Offer on an Rx page.',
  ContactPoint: 'Library A2 / R9: adverse event reporting or medical information line, on the Organization.',
};

/** Library guardrails and rules the validator enforces: [library reference, validator rule, check, severity here]. */
export const LIBRARY_RULES: ReadonlyArray<readonly [string, string, string, string]> = [
  ['R1 · RULE-VISIBLE-PARITY', 'text-not-visible', 'Every value in the schema must be visible on the page.', 'Medium (Critical for medical statements: off-label)'],
  ['R2 · RULE-FAIR-BALANCE', 'fair-balance', 'A node carrying benefit (indication) needs risk (warning, contraindication or adverse outcome) on the same page.', 'Critical (blocks)'],
  ['R4 · RULE-NO-PRODUCT', 'unbranded-drug', 'No Drug node on an unbranded disease page (no brand visible).', 'Critical (blocks)'],
  ['R6 · RULE-NO-RATING-RX', 'rx-rating', 'No Review or AggregateRating on a prescription Drug.', 'Critical (blocks)'],
  ['R7 · project rule', 'rx-commercial', 'No Product or Offer on prescription-medicine pages.', 'Critical (blocks)'],
  ['R9 · RULE-AE-CONTACT', 'ae-contact', 'An adverse event reporting line shown on the page belongs on the Organization as a ContactPoint.', 'Medium (site-level gap, not a false claim)'],
];

/** Gated property, or a gated field of an approval-type entity (e.g. ApprovedIndication.name). */
export const isGatedField = (type: string, prop: string) => isGated(type, prop) || !!FIELDS[type]?.some((x) => x.prop === prop && x.kind === 'gated');
