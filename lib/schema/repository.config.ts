// Pharma Schema Repository: the ONE rule source.
// Mirrors .claude/skills/pharma-schema-repository/SKILL.md. Generator, validator, audit and UI
// import from here and never redefine these lists. Change the skill and this file together.
// TODO(Indegene library): re-check every list below against the Indegene GEO Accelerator Schema
// Library when it is shared; v1 treats the skill as the source of truth.

export type FieldKind = 'text' | 'url' | 'date' | 'gated' | `enum:${'prescriptionStatus' | 'audienceType' | 'status' | 'trialDesign'}`;
export type Field = { prop: string; kind: FieldKind };

/** Repository groups: [key, label, description, types]. 34 types. */
export const REPO_GROUPS: ReadonlyArray<readonly [string, string, string, readonly string[]]> = [
  ['medicine', 'Product & drug identity', 'Branded medicine pages, product overviews and prescribing information.', ['Drug', 'DrugClass', 'DrugStrength', 'Substance']],
  ['dosing', 'Dosing, indications & safety', 'Label-backed prescribing, administration and important safety information.', ['DoseSchedule', 'ApprovedIndication', 'DrugLegalStatus', 'MedicalContraindication']],
  ['disease', 'Disease education & diagnostics', 'Condition overviews, symptoms, risk factors and diagnostic testing.', ['MedicalCondition', 'MedicalSignOrSymptom', 'MedicalRiskFactor', 'MedicalTest', 'DiagnosticProcedure']],
  ['evidence', 'Clinical trials & evidence', 'Trial pages, study results, research publications and guidelines.', ['MedicalTrial', 'MedicalObservationalStudy', 'MedicalScholarlyArticle', 'MedicalGuideline', 'Dataset']],
  ['content', 'HCP & patient content', 'Medical resources, visible FAQs, media and audience information.', ['MedicalWebPage', 'MedicalAudience', 'FAQPage', 'VideoObject']],
  ['providers', 'Organizations, clinicians & reviewers', 'Company identity, medical reviewers and healthcare provider listings.', ['Organization', 'Person', 'MedicalOrganization', 'MedicalClinic', 'Physician']],
  ['access', 'Savings & patient access', 'Savings program pages and documented cost information.', ['WebPage', 'DrugCost', 'ContactPoint']],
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
export const CONDITION_RE = /\b(high (?:bad )?(?:ldl[- ]?c? )?cholesterol|(?:high )?ldl[- ]?c(?:holesterol)?|hyperlipidemia|hypercholesterolemia|(?:high )?blood pressure|hypertension|(?:type [12] )?diabetes|heart failure|atrial fibrillation|obesity|alzheimer'?s(?: disease)?|asthma|copd|psoriasis|(?:rheumatoid |psoriatic )?arthritis|crohn'?s disease|ulcerative colitis|multiple sclerosis|migraine|depression|schizophrenia|hiv|hepatitis [bc]|melanoma|(?:non-small cell |small cell )?lung cancer|(?:triple-negative )?breast cancer|(?:urothelial |bladder |non-muscle invasive bladder )cancer|bladder cancer|(?:colorectal|gastric|cervical|endometrial|esophageal|head and neck|kidney|liver|ovarian|prostate|renal cell|skin) cancer|(?:hodgkin|non-hodgkin) lymphoma|lymphoma|leukemia|myeloma|carcinoma)\b/i;

/** Page types where Product/Offer markup is a critical pharma finding (prescription-medicine pages). */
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
  Product: { feature: 'Product snippets', required: ['name'], recommended: ['offers', 'review', 'aggregateRating'], note: 'Prescription medicines are not appropriate for commercial product markup.' },
  WebSite: { feature: 'Site name', required: ['name', 'url'], recommended: ['alternateName'], note: 'Google reads the site name from WebSite markup on the homepage.' },
  HowTo: { feature: 'HowTo (retired)', required: [], recommended: [], note: 'Google no longer shows HowTo rich results.' },
};
export const NO_GOOGLE_FEATURE_RE = /^(Drug|Medical|DrugStrength|DrugClass|DrugCost|Hospital|Physician)/;

/** Generator fields per type (required first, then recommended; gated marked). */
const f = (prop: string, kind: FieldKind = 'text'): Field => ({ prop, kind });
export const FIELDS: Record<string, readonly Field[]> = {
  MedicalWebPage: [f('name'), f('url', 'url'), f('medicalAudience', 'enum:audienceType'), f('lastReviewed', 'date'), f('reviewedBy')],
  WebPage: [f('name'), f('url', 'url')], AboutPage: [f('name'), f('url', 'url')], CollectionPage: [f('name'), f('url', 'url')], FAQPage: [f('name'), f('url', 'url')],
  Drug: [f('name'), f('proprietaryName'), f('nonProprietaryName'), f('activeIngredient'), f('dosageForm'), f('administrationRoute'), f('prescriptionStatus', 'enum:prescriptionStatus'), f('doseSchedule', 'gated'), f('warning', 'gated'), f('legalStatus', 'gated')],
  DrugStrength: [f('strengthValue'), f('strengthUnit')],
  DrugClass: [f('name')], Substance: [f('name'), f('activeIngredient')],
  DoseSchedule: [f('doseValue', 'gated'), f('doseUnit', 'gated'), f('frequency', 'gated'), f('targetPopulation', 'gated')],
  ApprovedIndication: [f('name', 'gated')], DrugLegalStatus: [f('name', 'gated'), f('applicableLocation')], MedicalContraindication: [f('name', 'gated')],
  MedicalCondition: [f('name'), f('alternateName'), f('riskFactor'), f('typicalTest'), f('signOrSymptom'), f('possibleTreatment', 'gated')],
  MedicalSignOrSymptom: [f('name')], MedicalRiskFactor: [f('name')], MedicalTest: [f('name'), f('usedToDiagnose')], DiagnosticProcedure: [f('name'), f('procedureType')],
  MedicalTrial: [f('name'), f('identifier'), f('phase'), f('trialDesign', 'enum:trialDesign'), f('status', 'enum:status'), f('healthCondition'), f('sponsor')],
  MedicalStudy: [f('name'), f('identifier'), f('status', 'enum:status'), f('healthCondition'), f('sponsor')],
  MedicalObservationalStudy: [f('name'), f('status', 'enum:status'), f('healthCondition'), f('sponsor')],
  MedicalScholarlyArticle: [f('headline'), f('datePublished', 'date'), f('author'), f('publicationType')],
  Article: [f('headline'), f('datePublished', 'date'), f('author')],
  MedicalGuideline: [f('name'), f('guidelineDate', 'date'), f('evidenceLevel', 'gated')],
  MedicalTherapy: [f('name'), f('drug', 'gated'), f('indication', 'gated')],
  Dataset: [f('name'), f('description'), f('url', 'url')],
  MedicalAudience: [f('audienceType', 'enum:audienceType')],
  VideoObject: [f('name'), f('description'), f('thumbnailUrl', 'url'), f('uploadDate', 'date'), f('duration'), f('contentUrl', 'url'), f('embedUrl', 'url')],
  Organization: [f('name'), f('legalName'), f('url', 'url'), f('logo', 'url'), f('sameAs', 'url')],
  WebSite: [f('name'), f('url', 'url')],
  Person: [f('name'), f('jobTitle')],
  MedicalOrganization: [f('name'), f('address'), f('telephone'), f('medicalSpecialty')], MedicalClinic: [f('name'), f('address'), f('telephone'), f('medicalSpecialty')], Physician: [f('name'), f('address'), f('medicalSpecialty')],
  DrugCost: [f('costCategory'), f('costCurrency'), f('costPerUnit', 'gated')],
  ContactPoint: [f('contactType'), f('telephone'), f('areaServed')],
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
};

/** Gated property, or a gated field of an approval-type entity (e.g. ApprovedIndication.name). */
export const isGatedField = (type: string, prop: string) => isGated(type, prop) || !!FIELDS[type]?.some((x) => x.prop === prop && x.kind === 'gated');
