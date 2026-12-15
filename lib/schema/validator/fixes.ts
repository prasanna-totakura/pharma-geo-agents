// Safe auto-fixes. They may only remove, link, reformat, or copy a value from page evidence.
import { delAt, extractScript, getAt, pretty, setAt, type JsonObj, type Path } from '../jsonld';
import type { Finding, FixOp } from '../types';
import { validate, type ValidateOptions } from './index';

function applyOp(text: string, op: FixOp): string {
  const { body } = extractScript(text);
  if (op.kind === 'removeTrailingCommas') return body.replace(/,(\s*[}\]])/g, '$1');
  const o = JSON.parse(body);
  switch (op.kind) {
    case 'addContext': {
      const r = (Array.isArray(o) ? o[0] : o) as JsonObj;
      const copy = { ...r };
      for (const k of Object.keys(r)) delete r[k];
      Object.assign(r, { '@context': 'https://schema.org' }, copy);
      break;
    }
    case 'remove': delAt(o, op.path); break;
    case 'set': setAt(o, op.path, op.value); break;
    case 'setMany': {
      const n = getAt(o, op.path) as JsonObj | undefined;
      if (n) Object.assign(n, op.values);
      break;
    }
    case 'merge': {
      // Keep the first node; copy over properties it lacks; delete the rest (deepest/last first).
      const [first, ...rest] = op.paths;
      const keep = getAt(o, first) as JsonObj;
      for (const p of rest) {
        const n2 = getAt(o, p) as JsonObj | undefined;
        if (n2) for (const k of Object.keys(n2)) if (keep[k] == null) keep[k] = n2[k];
      }
      [...rest].sort(cmpPathDesc).forEach((p) => delAt(o, p));
      break;
    }
  }
  return pretty(o);
}

const cmpPathDesc = (a: Path, b: Path) => {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) return typeof a[i] === 'number' && typeof b[i] === 'number' ? (b[i] as number) - (a[i] as number) : 0;
  }
  return b.length - a.length;
};

/** Apply the fix of one finding (by id) and return the new text. Re-validates first so ids are current. */
export function applyFix(text: string, findingId: string, opts: ValidateOptions = {}): { text: string; applied: Finding | null } {
  const r = validate(text, opts);
  const f = r.findings.find((x) => x.id === findingId);
  if (!f?.fix) return { text, applied: null };
  return { text: applyOp(text, f.fix.op), applied: f };
}

/** "Fix all": repeat the first fixable non-info finding, up to 40 times, until nothing changes. */
export function applyAll(text: string, opts: ValidateOptions = {}): { text: string; applied: Finding[] } {
  let t = text;
  const applied: Finding[] = [];
  for (let i = 0; i < 40; i++) {
    const r = validate(t, opts);
    const f = r.findings.find((x) => x.fix && x.severity !== 'info');
    if (!f) break;
    const t2 = applyOp(t, f.fix!.op);
    if (t2 === t) break;
    applied.push(f);
    t = t2;
  }
  return { text: t, applied };
}
