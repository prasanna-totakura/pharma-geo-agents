// Every finding message, "why it matters" line and recommendation, in one place (plain language).
// Pattern for a message: what is missing or wrong · where (schema type and property) · why it matters.
// The recommendation (what to do) is separate, so the UI can show "Current status" then "Recommendation".
// Pure: no DB, no DOM. Imported by the validator, coverage, health, audit summary and the UI.
import { short } from './text';

export type Msg = { message: string; why?: string };

const q = (s: string, n = 80) => `“${short(s, n)}”`;
const an = (w: string) => (/^[aeiou]/i.test(w) ? `an ${w}` : `a ${w}`);
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const props = (xs: string[]) => list(xs.map((x) => `"${x}"`));
const of = (t: string) => (t === 'this entity' ? 'this entity' : `the ${t} schema`);

/** Short explanation of a term, used where it first appears in a message. */
export const TERM = {
  id: '@id (permanent ID)',
  context: '@context (the vocabulary declaration)',
  mainEntity: 'mainEntity (the main topic of the page)',
};

export const M = {
  // ── Syntax ──
  scriptExtracted: (): Msg => ({ message: 'The JSON-LD was read from a <script type="application/ld+json"> block.' }),
  jsonTrailingComma: (): Msg => ({ message: 'The current schema is not valid JSON: there is a comma before a closing bracket.', why: 'Search engines and AI tools discard the whole block when it does not parse.' }),
  jsonInvalid: (err: string): Msg => ({ message: `The current schema is not valid JSON (${err}).`, why: 'Search engines and AI tools discard the whole block when it does not parse.' }),
  topArray: (): Msg => ({ message: 'The current schema starts with a list of items instead of one object with @graph.', why: 'One object with @graph keeps all items of the page together.' }),
  contextMissing: (): Msg => ({ message: `The current schema has no ${TERM.context}.`, why: 'Without it, tools cannot tell that the terms come from Schema.org.' }),
  contextOther: (c: string): Msg => ({ message: `The ${TERM.context} is not Schema.org (${c}).`, why: 'Only Schema.org terms are read by search engines and this agent.' }),
  contextHttp: (): Msg => ({ message: 'The @context uses http://schema.org; use https://schema.org.' }),

  // ── Vocabulary ──
  typeUnknown: (t: string): Msg => ({ message: `"${t}" is not a Schema.org type (it may be misspelled).`, why: 'Search engines and AI tools ignore types that are not in the Schema.org vocabulary.' }),
  typeSuperseded: (t: string, by: string): Msg => ({ message: `The type "${t}" is out of date in Schema.org. Use "${by}" instead.` }),
  vocabNotLoaded: (t: string): Msg => ({ message: `Property data for ${t} is not loaded, so its properties were not checked.` }),
  propNotAllowed: (k: string, t: string): Msg => ({ message: `${of(t)[0].toUpperCase()}${of(t).slice(1)} has "${k}", which is not a Schema.org property of ${t}.`, why: 'Search engines ignore unsupported properties, and they make the schema look unreliable.' }),
  propSuperseded: (k: string, by: string, t: string): Msg => ({ message: `"${k}" on ${of(t)} is out of date in Schema.org. Use "${by}" instead.` }),
  valueType: (k: string, t: string, range: string, v: string): Msg => ({ message: `"${k}" on ${of(t)} should be ${an(range)}, not a sentence (${q(v, 60)}).`, why: k === 'geographicArea' ? 'Use an AdministrativeArea such as {"@type": "Country", "name": "United States"}.' : `Use ${an(range)} entity with a name.` }),
  urlRelative: (k: string, t: string): Msg => ({ message: `"${k}" on ${of(t)} is not a full web address.`, why: 'Use an absolute URL that starts with https://.' }),
  dateFormat: (k: string, t: string): Msg => ({ message: `"${k}" on ${of(t)} is not written as a date in the YYYY-MM-DD format.`, why: 'Tools read dates only in the ISO 8601 format.' }),
  durationFormat: (t: string): Msg => ({ message: `"duration" on ${of(t)} is not in the ISO 8601 format (for example PT2M for 2 minutes).` }),
  enumValue: (k: string, t: string, allowed: readonly string[]): Msg => ({ message: `"${k}" on ${of(t)} has a value Schema.org does not allow. Use one of: ${allowed.join(', ')}.` }),

  // ── Repository and Google ──
  repoRequired: (t: string, miss: string[]): Msg => ({ message: `The ${t} schema has no ${props(miss)}, which the Pharma Schema Repository requires.` }),
  repoRequiredWhy: (shown: string[] | null): string => (shown ? `The page shows the value: ${shown.map((v) => q(v, 40)).join(', ')}.` : 'The value must come from visible or approved content; the agent does not invent it.'),
  googleRequired: (t: string, miss: string[], feature: string): Msg => ({ message: `The ${t} schema has no ${props(miss)}, which Google requires for ${feature} results.` }),
  googleWhy: (canFix: boolean): string => (canFix ? 'The values are shown on the page.' : 'The values must come from approved content; the agent does not invent them.'),

  // ── Pharma screening ──
  rxCommercial: (t: string, pageType: string): Msg => ({ message: `The current schema has ${t} on a prescription-medicine page (${pageType.toLowerCase()}).`, why: 'Prescription medicines are not retail products, and a copay or support programme is not an offer.' }),
  approvalEntityEvidenced: (t: string): Msg => ({ message: `The ${t} schema holds label content that the page shows. MLR must approve it before it is published.` }),
  approvalEntityUnsupported: (t: string): Msg => ({ message: `The ${t} schema holds label content with no approved source.`, why: 'Label content must trace to approved text.' }),
  gatedEvidenced: (k: string, t: string): Msg => ({ message: `"${k}" on the ${t} schema is a gated medical value. The page shows it, but MLR must approve it before it is published.` }),
  gatedUnsupported: (k: string, t: string): Msg => ({ message: `"${k}" on ${of(t)} is a gated medical value with no approved source.`, why: 'Dosing, safety, approved use and similar values must trace to approved content.' }),
  pregnancyCategory: (t: string): Msg => ({ message: `"pregnancyCategory" on ${of(t)} uses the old A, B, C, D, X letters, which current US labels no longer use.`, why: 'Use the label’s pregnancy text in pregnancyWarning instead (Guardrail R8).' }),
  recognizingAuthority: (t: string, v: string): Msg => ({ message: `"recognizingAuthority" on ${of(t)} is plain text (${q(v, 40)}). It means a body that recognises the entity, such as a regulator, not the manufacturer.`, why: 'A misused property states a relationship that is not true. Use manufacturer → Organization @id for the company.' }),
  manufacturerText: (t: string): Msg => ({ message: `"manufacturer" on ${of(t)} is plain text instead of a link to the Organization.`, why: 'Link the Organization by its @id so tools know it is the same company.' }),
  claim: (k: string, t: string, s: string): Msg => ({ message: `"${k}" on ${of(t)} makes a promotional, comparative or absolute claim: ${q(s)}.`, why: 'Claims need substantiation and MLR approval.' }),
  approvalClaim: (k: string, t: string, s: string): Msg => ({ message: `"${k}" on ${of(t)} states an approval or approved use: ${q(s)}. MLR must review the wording.`, why: 'Statements such as "FDA-approved" or "indicated for" are regulated. Structured data repeats them out of context, so MLR must approve the wording.' }),
  offLabel: (t: string, diseases: string[], s: string): Msg => ({ message: `The description on ${of(t)} names ${list(diseases)}, which the page does not mention (possible off-label statement): ${q(s)}.`, why: 'Structured data must not state uses that the approved page does not.' }),
  fairBalance: (): Msg => ({ message: 'The current schema states the approved use but carries no risk information (warning, contraindication or side effects).', why: 'Benefit claims need balanced risk information from the same approved content (RULE-FAIR-BALANCE, R2).' }),
  rxRatingProp: (k: string): Msg => ({ message: `The Drug schema has "${k}" on a prescription medicine.`, why: 'Ratings on prescription medicines create adverse event reporting duties and promotional risk (RULE-NO-RATING-RX, R6).' }),
  rxRatingNode: (t: string): Msg => ({ message: `The current schema has ${t} on a prescription-medicine page.`, why: 'No patient ratings or reviews for prescription medicines (RULE-NO-RATING-RX, R6).' }),
  unbrandedDrug: (name: unknown): Msg => ({ message: `The current schema has a Drug (${q(String(name), 40)}) on an unbranded disease page that names no brand.`, why: 'Unbranded disease pages must not link to a product (RULE-NO-PRODUCT, R4).' }),
  aeContact: (phone: string): Msg => ({ message: `The page shows a side-effect reporting line (${short(phone, 30)}), but the Organization schema has no ContactPoint for it.`, why: 'Every product site shows how to report side effects; model it as a ContactPoint on the Organization (RULE-AE-CONTACT, R9).' }),
  substanceForDrug: (name: string): Msg => ({ message: `The current schema uses Substance for the marketed medicine ${q(name, 50)}. Use Drug.`, why: 'Substance describes a chemical; tools do not read it as a medicine with a brand, prescription status and manufacturer.' }),

  // ── Content ──
  evidenceMismatch: (k: string, t: string, s: string, page: string, sel: string): Msg => ({ message: `"${k}" on the ${t} schema is ${q(s, 60)}, but the page shows ${q(page, 60)}.`, why: `Schema values must match the visible content (found in ${sel}).` }),
  questionHidden: (s: string): Msg => ({ message: `The FAQ schema has a question that is not visible on the page: ${q(s, 70)}.`, why: 'Structured data must describe visible content only.' }),
  textNotVisible: (k: string, t: string, s: string): Msg => ({ message: `"${k}" on ${of(t)} is not visible on the page: ${q(s, 70)}.`, why: 'Change the page or the schema so they match (RULE-VISIBLE-PARITY).' }),
  audienceConflict: (at: string): Msg => ({ message: `The medicalAudience is "${at}", but this page is for healthcare professionals.` }),

  // ── Relationships ──
  idConflict: (id: string, n: number, names: string): Msg => ({ message: `The ${TERM.id} ${id} is used ${n} times with different values (${names}).`, why: 'Tools cannot tell which values are correct.' }),
  idDuplicate: (id: string, n: number): Msg => ({ message: `The ${TERM.id} ${id} is defined ${n} times. Keep one definition.` }),
  refElsewhere: (r: string): Msg => ({ message: `${r} is defined on another page or block of the site.` }),
  refDangling: (r: string): Msg => ({ message: `The current schema links to ${r}, but nothing on the site defines it.`, why: 'A link that points to nothing breaks the connection between items. Add the item or remove the link.' }),
  entitiesUnlinked: (n: number, types: string[], noIds: boolean): Msg => ({ message: `The ${n} items in the current schema (${types.join(', ')}) have ${noIds ? 'no @id and ' : ''}no links between them (mainEntity, about, publisher).`, why: 'Without links, tools cannot tell which medicine the page is about or who publishes it. Give each item an @id and link them.' }),
  pageNoMainEntity: (page: string, subject: string): Msg => ({ message: `The ${page} schema does not point to the ${subject} it is about (no mainEntity or about).`, why: 'Link the page to its main topic by @id, for example "mainEntity": {"@id": "…#drug"}.' }),
  audienceStandalone: (): Msg => ({ message: 'MedicalAudience stands on its own instead of inside the page’s medicalAudience.' }),
  duplicateEntity: (n: number, t: string, names: string): Msg => ({ message: `The current schema has ${n} separate ${t} items (${names}).`, why: 'Keep one item per entity, each with a stable @id.' }),
  orgsUnlinked: (): Msg => ({ message: 'The current schema has more than one Organization with no @id linking them.' }),
  noId: (t: string, suggestedId?: string): Msg => ({
    message: `The ${t} schema has no ${TERM.id}. Without it, other pages and AI tools can't link to this ${t === 'MedicalWebPage' || t === 'WebPage' ? 'page' : 'item'} as one item.${suggestedId ? ` Add @id: ${suggestedId}.` : ''}`,
  }),

  // ── Page coverage ──
  noSchema: (pageType: string): Msg => ({ message: `This ${pageType.toLowerCase()} page has no structured data. Search engines and AI tools get no machine-readable description of it.`, why: 'The server HTML has no <script type="application/ld+json"> block.' }),

  // ── Rule categories (config/rules.json) ──
  ruleMissingType: (t: string, cat: string, note: string, pageType: string): Msg => ({
    message: `The page has no ${t} schema. ${t} is ${an(cat)} item for ${pageType.toLowerCase()} pages. ${note}`,
    why: `Without it, search engines and AI tools can't read this part of the page as structured data.`,
  }),
  ruleMissingProp: (owner: string, prop: string, cat: string, note: string, shown?: string): Msg => ({
    message: `The ${owner} schema has no ${prop}. ${prop} is ${an(cat)} property here. ${note}`.trim(),
    why: shown ? `The page shows it (${q(shown)}), so the value can be copied from the page.` : 'The page does not show it yet, so it can\'t be filled in: add it to the visible page first, then to the schema.',
  }),
  mainEntityMissing: (pageNode: string, suggested?: string): Msg => ({
    message: `The ${pageNode} schema has no ${TERM.mainEntity}. Without it, AI tools can't tell what this page is about.`,
    why: `mainEntity (or about) is a Must-have on every page. ${suggested ? `Point it at ${suggested}.` : 'Point it at the item the page is about (for example the Drug or the MedicalCondition).'}`,
  }),
  needsApproval: (label: string, value: string, section?: string): Msg => ({
    message: `Needs MLR approval: the page shows text for ${label}${section ? ` in “${section}”` : ''}, but no MLR approval is recorded for it.`,
    why: `${label} is a Restricted property. It is generated only from the visible text (${q(value, 90)}), kept out of the export and never published until MLR approves it.`,
  }),
  restrictedUnapproved: (label: string): Msg => ({
    message: `The current schema has a value for ${label}, which is a Restricted property, and no MLR approval is recorded for it.`,
    why: 'Restricted values (approved use, warnings, dose, pregnancy and breastfeeding text, contraindications, side effects, codes, prices) must trace to approved label text.',
  }),
  notAllowedPresent: (label: string, note: string): Msg => ({
    message: `The current schema has ${label}, which is Not allowed here. ${note}`,
    why: 'Not allowed items are never added, even if the page content suggests them.',
  }),
};

/** "Current schema" column of the schema-types table. */
export const CURRENT = {
  present: (t: string) => `${t} is in the current schema.`,
  presentNeedsFix: (t: string, probs: string[]) => `${t} is in the current schema, but ${probs.join('; ')}.`,
  noMainEntity: () => `the page does not point to its main topic (no ${TERM.mainEntity})`,
  noId: (n: number) => `${n === 1 ? 'one item has' : `${n} items have`} no ${TERM.id}`,
  otherPageType: (other: string, pageType: string, t: string) => `${other} is used; ${an(pageType.toLowerCase())} page should be ${t}.`,
  substanceUsed: () => 'Substance is used; a marketed medicine should be Drug.',
  missingMlr: () => 'Not in the current schema. Values stay empty until MLR approves the source text.',
  missing: () => 'Not in the current schema.',
  none: () => 'This page has no current schema.',
  notRecommendedRx: (t: string) => `${t} is in the current schema of a prescription-medicine page.`,
  presentNotRecommended: (t: string, pageType: string) => `${t} is in the current schema (not in the recommended set for ${pageType.toLowerCase()} pages).`,
};

/** Schema health: why a property counts as wrong. */
export const HEALTH_WHY = {
  questionsFound: (n: number) => `${n === 1 ? '1 question' : `${n} questions`} in the current schema`,
  hiddenQuestions: (n: number) => `${n === 1 ? '1 question is' : `${n} questions are`} not visible on the page`,
  absentQuestions: (n: number) => `${n === 1 ? '1 visible question is' : `${n} visible questions are`} missing`,
  twice: 'The same item is defined twice with different values',
  mismatch: 'Does not match the page',
};

/** Recommendation (what to do) per rule, shown after "Current status". */
const REC: Record<string, (path: string) => string> = {
  'no-markup': () => 'Generate an evidence-backed JSON-LD draft for this page in the Schema Generator, validate it and send it for review.',
  'rule-missing': (p) => `Add ${p} in the Schema Generator, using only values that are visible on the page or approved. If the page does not show the value, add it to the page first.`,
  'rule-mlr': (p) => `Send the visible text for ${p} to MLR. Record the approval in this audit; until then the value stays out of the export and is never published.`,
  'rule-restricted': (p) => `Remove ${p} from the current schema, or record the MLR approval for the exact text.`,
  'rule-not-allowed': (p) => `Remove ${p} from the schema. It is never added, even if the page content suggests it.`,
  'fair-balance': () => 'Add the approved risk information (warning, contraindication or side effects) next to the approved use, or remove the approved use.',
  'rx-rating': () => 'Remove the Review or AggregateRating from the prescription medicine.',
  'unbranded-drug': () => 'Remove the Drug: this page names no brand (unbranded disease content).',
  'ae-contact': () => 'Add the side-effect reporting line to the Organization as a ContactPoint (contactType "adverse event reporting").',
  'substance-for-drug': () => 'Change the type to Drug and point the page to it with mainEntity.',
  'approval-claim': () => 'Send the wording to MLR. If approved, keep it word for word as on the page; otherwise remove it from the schema.',
  'entities-unlinked': () => 'Give each item an @id and link them: page → mainEntity → Drug, publisher → Organization.',
  'page-no-main-entity': () => 'Add "mainEntity": {"@id": …} on the page, pointing to the medicine or condition.',
  'audience-standalone': () => 'Move the audience into MedicalWebPage.medicalAudience.',
  'duplicate-entity': () => 'Keep one item per entity, each with a stable @id.',
  'value-type': () => 'Replace the text with an item of the expected type.',
  'gated-evidenced': () => 'Record the MLR approval reference, or leave the property out.',
  'gated-unsupported': () => 'Remove the property until an approved source exists.',
  claim: () => 'Remove the claim from the schema unless MLR has approved it.',
  'off-label': () => 'Remove the statement; structured data may not state uses that the page does not.',
};

/** What to do about a finding: the validator's safe fix if it has one, else the rule's recommendation. */
export function recommendation(f: { rule: string; path?: string | null; fix?: unknown }): string {
  const fix = f.fix as { label?: string } | null | undefined;
  if (fix?.label) return `${fix.label} (safe fix in the validator).`;
  return REC[f.rule]?.(f.path ?? '') ?? 'Correct the schema in the Schema Generator, then validate it again.';
}
