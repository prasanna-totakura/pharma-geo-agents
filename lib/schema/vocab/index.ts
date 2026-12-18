// Schema.org vocabulary lookups over the bundled official release.
import { VOCAB } from './vocab.generated';

type ClassEntry = readonly [readonly string[], readonly string[]];
const classes = VOCAB.classes as unknown as Record<string, ClassEntry>;
const members = VOCAB.members as unknown as Record<string, readonly string[]>;
const superseded = VOCAB.superseded as unknown as Record<string, string>;
const ranges = VOCAB.ranges as unknown as Record<string, readonly string[]>;

export const VOCAB_VERSION = VOCAB.version;
const memberSet = new Set(Object.values(members).flat());

/** Every class name in the vocabulary (for "Other Schema.org types"). */
export const allTypes = () => Object.keys(classes).sort();
/** A class name defined in the vocabulary. */
export const isKnownType = (t: string) => Object.hasOwn(classes, t);
/** An enumeration member (e.g. PrescriptionOnly) used as a @type is also accepted by consumers. */
export const isEnumMember = (t: string) => memberSet.has(t);
export const supersededBy = (term: string): string | undefined => superseded[term];
export const rangesOf = (prop: string): readonly string[] => ranges[prop] ?? [];
export const enumMembers = (enumClass: string): readonly string[] => members[enumClass] ?? [];

const cache = new Map<string, Set<string>>();
/** All properties valid on a type, including those inherited from every parent. */
export function propsFor(t: string): Set<string> | null {
  if (!isKnownType(t)) return null;
  const hit = cache.get(t);
  if (hit) return hit;
  const out = new Set<string>();
  const seen = new Set<string>();
  const walk = (c: string) => {
    if (seen.has(c) || !classes[c]) return;
    seen.add(c);
    classes[c][1].forEach((p) => out.add(p));
    classes[c][0].forEach(walk);
  };
  walk(t);
  cache.set(t, out);
  return out;
}

/** True when `t` is `ancestor` or inherits from it. */
export function isA(t: string, ancestor: string): boolean {
  const seen = new Set<string>();
  const walk = (c: string): boolean => {
    if (c === ancestor) return true;
    if (seen.has(c) || !classes[c]) return false;
    seen.add(c);
    return classes[c][0].some(walk);
  };
  return walk(t);
}
