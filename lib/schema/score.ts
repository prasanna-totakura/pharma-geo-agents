// Page status ladder (audit skill). The only score is schema health (lib/schema/health.ts); the old
// diagnostic score (weighted buckets) was removed in Part C.
import type { Finding, Severity } from './types';
import { SEVERITIES } from './types';

export const isBlocking = (f: Pick<Finding, 'layer' | 'severity'>) => f.layer === 'pharma' && f.severity === 'critical';

export type PageStatus = 'Blocked – medical conflict' | 'No schema' | 'Critical errors' | 'Needs work' | 'Minor issues' | 'Healthy';
export const STATUS_CLASS: Record<PageStatus, string> = {
  'Blocked – medical conflict': 'blk', 'No schema': 'info', 'Critical errors': 'critical', 'Needs work': 'high', 'Minor issues': 'medium', Healthy: 'ok',
};

/** First match wins. `open` = findings not resolved/accepted. Google findings never raise a status. */
export function pageStatus(open: Pick<Finding, 'layer' | 'severity'>[], hasMarkup: boolean): PageStatus {
  if (open.some(isBlocking)) return 'Blocked – medical conflict';
  if (!hasMarkup) return 'No schema';
  const scored = open.filter((f) => f.layer !== 'google');
  if (scored.some((f) => f.severity === 'critical')) return 'Critical errors';
  if (scored.some((f) => f.severity === 'high')) return 'Needs work';
  if (scored.some((f) => f.severity === 'medium')) return 'Minor issues';
  return 'Healthy';
}

export const sortFindings = <T extends { severity: Severity }>(a: T[]) =>
  [...a].sort((x, y) => SEVERITIES.indexOf(x.severity) - SEVERITIES.indexOf(y.severity));
