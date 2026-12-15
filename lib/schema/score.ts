// Diagnostic score (validator skill) and page status ladder (audit skill).
// NOT the schema health score: that is correct ÷ expected properties (lib/schema/health.ts).
import type { Bucket, Finding, Layer, Severity } from './types';
import { SEVERITIES } from './types';

export const SEV_WEIGHT: Record<Severity, number> = { critical: 100, high: 50, medium: 25, low: 10, info: 0 };
export const BUCKET_WEIGHT: Record<Bucket, number> = { syntax: 0.2, vocabulary: 0.2, relevance: 0.15, content: 0.3, relationships: 0.15 };
/** Google is deliberately absent: Google eligibility is reported separately and never scored (Q5). */
export const LAYER_BUCKET: Partial<Record<Layer, Bucket>> = {
  syntax: 'syntax', vocabulary: 'vocabulary', relevance: 'relevance', crawl: 'relevance', repository: 'relevance',
  content: 'content', pharma: 'content', relationships: 'relationships',
};
export const BUCKET_LABEL: Record<Bucket, string> = {
  syntax: 'Syntax', vocabulary: 'Vocabulary', relevance: 'Relevance', content: 'Content consistency', relationships: 'Relationships',
};

export function diagnosticScore(findings: Pick<Finding, 'layer' | 'severity'>[]) {
  const buckets: Record<Bucket, number> = { syntax: 100, vocabulary: 100, relevance: 100, content: 100, relationships: 100 };
  for (const f of findings) {
    const b = LAYER_BUCKET[f.layer];
    if (b) buckets[b] = Math.max(0, buckets[b] - SEV_WEIGHT[f.severity]);
  }
  let s = 0;
  for (const k of Object.keys(BUCKET_WEIGHT) as Bucket[]) s += buckets[k] * BUCKET_WEIGHT[k];
  return { buckets, score: Math.round(s) };
}

export const isBlocking = (f: Pick<Finding, 'layer' | 'severity'>) => f.layer === 'pharma' && f.severity === 'critical';

export type PageStatus = 'Blocked – medical conflict' | 'No markup' | 'Critical errors' | 'Needs work' | 'Minor issues' | 'Healthy';
export const STATUS_CLASS: Record<PageStatus, string> = {
  'Blocked – medical conflict': 'blk', 'No markup': 'info', 'Critical errors': 'critical', 'Needs work': 'high', 'Minor issues': 'medium', Healthy: 'ok',
};

/** First match wins. `open` = findings not resolved/accepted. Google findings never raise a status. */
export function pageStatus(open: Pick<Finding, 'layer' | 'severity'>[], hasMarkup: boolean): PageStatus {
  if (open.some(isBlocking)) return 'Blocked – medical conflict';
  if (!hasMarkup) return 'No markup';
  const scored = open.filter((f) => f.layer !== 'google');
  if (scored.some((f) => f.severity === 'critical')) return 'Critical errors';
  if (scored.some((f) => f.severity === 'high')) return 'Needs work';
  if (scored.some((f) => f.severity === 'medium')) return 'Minor issues';
  return 'Healthy';
}

export const sortFindings = <T extends { severity: Severity }>(a: T[]) =>
  [...a].sort((x, y) => SEVERITIES.indexOf(x.severity) - SEVERITIES.indexOf(y.severity));
