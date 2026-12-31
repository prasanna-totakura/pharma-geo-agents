// Page status ladder (audit skill), from the Part D levels. The only score is schema health (lib/schema/health.ts).
import type { Finding, Severity } from './types';
import { SEVERITIES } from './types';

/** Blocked is a gate: any open Blocked finding (Google eligibility never blocks). */
export const isBlocking = (f: Pick<Finding, 'layer' | 'severity'>) => f.severity === 'blocked' && f.layer !== 'google';

export type PageStatus = 'Blocked' | 'No schema' | 'Needs work' | 'Minor issues' | 'Healthy';
export const STATUS_CLASS: Record<PageStatus, string> = {
  Blocked: 'blk', 'No schema': 'info', 'Needs work': 'high', 'Minor issues': 'medium', Healthy: 'ok',
};

/** First match wins. `open` = findings not resolved/accepted. Google findings and Notes never raise a status. */
export function pageStatus(open: Pick<Finding, 'layer' | 'severity'>[], hasMarkup: boolean): PageStatus {
  if (open.some(isBlocking)) return 'Blocked';
  if (!hasMarkup) return 'No schema';
  const scored = open.filter((f) => f.layer !== 'google');
  if (scored.some((f) => f.severity === 'high')) return 'Needs work';
  if (scored.some((f) => f.severity === 'medium')) return 'Minor issues';
  return 'Healthy';
}

export const sortFindings = <T extends { severity: Severity }>(a: T[]) =>
  [...a].sort((x, y) => SEVERITIES.indexOf(x.severity) - SEVERITIES.indexOf(y.severity));
