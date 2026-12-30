import { describe, it, expect } from 'vitest';
import rules from '@/config/rules.json';
import { isKnownType, isEnumMember, propsFor } from '@/lib/schema/vocab';

type Item = { id: string; category: string; type?: string; prop?: string; value?: string; anyOf?: string[] };
const all = (): Item[] => [
  ...(rules.base as Item[]),
  ...(rules.drugProduct.items as Item[]),
  ...Object.values(rules.siteTypes).flatMap((s) => s.items as Item[]),
];

describe('config/rules.json', () => {
  it('uses only the six categories', () => {
    for (const i of all()) expect(Object.keys(rules.categories), i.id).toContain(i.category);
  });
  it('has unique item ids', () => {
    const ids = all().map((i) => i.id);
    expect(ids.length).toBe(new Set(ids).size);
  });
  it('names only real Schema.org types and properties', () => {
    const bad: string[] = [];
    for (const i of all()) {
      for (const t of [i.type, ...(i.anyOf ?? [])].filter(Boolean) as string[]) if (!isKnownType(t)) bad.push(`${i.id}: type ${t}`);
      if (i.value && !isEnumMember(i.value) && i.value !== 'Clinician') bad.push(`${i.id}: value ${i.value}`);
      if (i.type && i.prop && i.prop !== '@id' && i.category !== 'notAllowed' && !propsFor(i.type)?.has(i.prop)) bad.push(`${i.id}: ${i.type}.${i.prop}`);
    }
    expect(bad).toEqual([]);
  });
  it('lists exactly the Not allowed properties that do not exist in Schema.org', () => {
    const missing = all().filter((i) => i.category === 'notAllowed' && i.type && i.prop && !propsFor(i.type)?.has(i.prop)).map((i) => `${i.type}.${i.prop}`);
    expect(missing.sort()).toEqual(['Drug.indication', 'Drug.possibleTreatment', 'MedicalTherapy.indication', 'MedicalTrial.phase']);
  });
  it('tier weights add up to 100', () => {
    const w = rules.scoring.weights;
    expect(w.must + w.should + w.optional).toBe(100);
  });
});
