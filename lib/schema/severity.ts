// Severity levels (Part D). Every level and mapping comes from config/rules.json:
//   Blocked – a gate: a Not allowed item is present, a Restricted value has no approved source, or a Block rule fails.
//   High    – a Must-have is missing or wrong.
//   Medium  – a Should-have is missing or wrong; a Conditional item is missing when its condition is met; a Warn rule fails.
//   Low     – an Optional item is missing.
//   Note    – neutral information; not counted.
// Every finding gets a one-line reason naming its category or rule ID. Pure: no DB.
import RULES from '@/config/rules.json';
import { LAYER_LABEL, type Layer, type Severity } from './types';

/** The validator's own check levels, mapped to the levels above through the config. */
export type CheckLevel = 'critical' | 'high' | 'medium' | 'low' | 'info';
type VRule = { category?: string; rule?: string };
const VR = RULES.validatorRules as unknown as Record<string, VRule>;
const SEV = RULES.severity;
const BLOCK = new Set(SEV.blockRules), WARN = new Set(SEV.warnRules);
const NEUTRAL = new Set(SEV.neutral);
const TEXT = RULES.ruleText as Record<string, string>;
const CAT_LABEL = Object.fromEntries(Object.entries(RULES.categories).map(([k, v]) => [k, v.label])) as Record<string, string>;
export const LEVEL_LABEL = SEV.labels as Record<Severity, string>;

/** Level for a validator finding. `pending`: a Restricted value the page shows, waiting for MLR approval. */
export function validatorLevel(rule: string, check: CheckLevel): Severity {
  if (NEUTRAL.has(rule)) return 'note';
  const v = VR[rule];
  if (v?.category) return SEV.category[v.category as keyof typeof SEV.category] as Severity;
  if (v?.rule && BLOCK.has(v.rule)) return SEV.ruleLevel.block as Severity;
  if (v?.rule && WARN.has(v.rule)) return SEV.ruleLevel.warn as Severity;
  return SEV.technical[check] as Severity;
}

const guardrailFor = (prop: string, fallback: string) => (/pregnan|breastfeed/i.test(prop) ? 'Guardrail R8' : fallback);
const an = (w: string) => (/^[aeiou]/i.test(w) ? `an ${w}` : `a ${w}`);

/** One-line reason naming the category or rule ID. `subject`: the property or type the finding is about. */
export function validatorReason(rule: string, level: Severity, layer: Layer, subject: string, pending: boolean): string {
  const L = LEVEL_LABEL[level];
  if (level === 'note') return 'Note – for information only; it does not count.';
  const v = VR[rule];
  if (v?.category === 'restricted') {
    const g = guardrailFor(subject, v.rule ?? 'Guardrail R1');
    if (pending) return `Blocked (needs MLR approval) – ${subject} is a Restricted property; the page shows the text, but no MLR approval is recorded (${g}).`;
    if (rule === 'approval-entity') return `${L} – ${subject} holds Restricted label content and has no approved source (${g}).`;
    return `${L} – ${subject} is a Restricted property and the page has no approved label text for it (${g}).`;
  }
  if (v?.category === 'notAllowed') return `${L} – ${subject} is Not allowed here (${v.rule}: ${TEXT[v.rule!] ?? ''}).`;
  if (v?.category) return `${L} – ${subject} is ${an(CAT_LABEL[v.category] ?? v.category)} item (${v.rule ?? 'rule categories'}).`;
  if (v?.rule) return `${L} – ${subject ? `${subject} fails ` : 'Fails '}${v.rule}: ${TEXT[v.rule] ?? ''}${BLOCK.has(v.rule) ? ' (Block rule)' : WARN.has(v.rule) ? ' (Warn rule)' : ''}.`;
  return `${L} – validator check “${rule}” (${LAYER_LABEL[layer]}): a technical error makes ${subject ? subject : 'the item'} wrong in the schema.`;
}

/** Category recorded on a validator finding (null when the check is not category-based). */
export const validatorCategory = (rule: string) => VR[rule]?.category ?? null;

/** Who must act (Part E): Restricted values → MLR; anything else Blocked → Not exportable until fixed; the rest → SEO. */
export type Owner = 'seo' | 'mlr' | 'not_exportable';
export const OWNER_LABEL = RULES.checker.owners as Record<Owner, string>;
export function ownerOf(f: { severity: Severity; category?: string | null; pending?: boolean; state?: string }): Owner {
  if (f.category === 'restricted' || f.pending || f.state?.startsWith('mlr_')) return 'mlr';
  if (f.severity === 'blocked') return 'not_exportable';
  return 'seo';
}
