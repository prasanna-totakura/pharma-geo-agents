// Shared types for the schema engine (pure: no DOM, no DB).

/** Part D levels (config/rules.json severity): Blocked is a gate; Note is neutral and not counted. */
export type Severity = 'blocked' | 'high' | 'medium' | 'low' | 'note';
export const SEVERITIES: Severity[] = ['blocked', 'high', 'medium', 'low', 'note'];
export const SEVERITY_LABEL: Record<Severity, string> = { blocked: 'Blocked', high: 'High', medium: 'Medium', low: 'Low', note: 'Note' };

export type Layer = 'syntax' | 'vocabulary' | 'repository' | 'google' | 'pharma' | 'content' | 'relationships' | 'relevance' | 'crawl';
export const LAYER_LABEL: Record<Layer, string> = {
  syntax: 'JSON syntax', vocabulary: 'Vocabulary', repository: 'Repository rules', google: 'Google eligibility',
  pharma: 'Pharma screening', content: 'Content consistency', relationships: 'Entity relationships',
  relevance: 'Relevance', crawl: 'Crawl / rendering',
};

/** Where a value came from. Only `detected` and `approved` count as page evidence for fixes. */
export type EvidenceSource = 'detected' | 'approved' | 'profile' | 'llm';
/** `section`: the labelled page section a gated value came from (shown to MLR reviewers). */
export type Evidence = { value: string; selector: string; source: EvidenceSource; note?: string; section?: string };

export type Audience = 'Patient' | 'Clinician' | 'General';

/** What the engine knows about one page. Built from a crawl (or a fixture in tests). */
export interface PageContext {
  url: string;            // canonical URL if present, else final fetched URL
  origin: string;         // https://www.example.com
  pageType: string;       // one of PAGE_TYPES in generator/recommend.ts
  audience: Audience;
  title: string;
  h1: string;
  text: string;           // visible text (untrusted data)
  crumbs: { name: string; url: string }[];
  faq: { q: string; a: string; selector: string }[];
  /** "Type.prop" -> evidence */
  evidence: Record<string, Evidence>;
  profile: { brand?: string; molecule?: string; organisation?: string };
  /** URL of the brand's product page; drives the shared Drug @id. */
  productUrl?: string;
  /** @ids defined elsewhere on the site (other pages or other JSON-LD blocks on this page). */
  siteIds?: string[];
  /** Site type (config/rules.json siteTypes key): the analyst's choice, else detected from the audit's pages. */
  siteType?: string;
  /** Audit market, e.g. "United States" (US-only rules such as rxcui). */
  market?: string;
}

export type FixOp =
  | { kind: 'removeTrailingCommas' }
  | { kind: 'addContext' }
  | { kind: 'remove'; path: (string | number)[] }
  | { kind: 'set'; path: (string | number)[]; value: unknown }
  | { kind: 'setMany'; path: (string | number)[]; values: Record<string, unknown> }
  | { kind: 'merge'; paths: (string | number)[][] };

export interface Fix { label: string; op: FixOp }

export interface Finding {
  id: string;             // stable within one validation: rule + path
  rule: string;
  severity: Severity;
  layer: Layer;
  message: string;
  path: string;           // display path, e.g. "@graph › 1 › dosage"
  why?: string;
  /** One line naming the rule category or rule ID (Part D). */
  reason?: string;
  /** Rule category when the check is category-based (restricted, notAllowed). */
  category?: string | null;
  /** A Restricted value the page shows, waiting for MLR approval. */
  pending?: boolean;
  fix?: Fix;
}

export interface GoogleRow { type: string; feature: string; ok: boolean | null; missing: string[]; note: string }

export interface ValidationResult {
  empty?: boolean;
  parsed: unknown | null;
  broken: boolean;
  findings: Finding[];
  types: string[];
  google: GoogleRow[];
  blocked: boolean;       // any critical pharma finding
  reviewNote: string;
}
