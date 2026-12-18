import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { gatedValues, findSections } from '@/lib/crawl/sections';
import { crawlPage } from '@/lib/crawl/page';
import type { Segment } from '@/lib/crawl/extract';
import { startFixtureSite } from './helpers/fixtureServer';

let n = 0;
const seg = (tag: string, text: string): Segment => ({ id: `s${++n}`, selector: `main > ${tag}:nth-of-type(${n})`, text, tag });
const INDICATION = 'Cardivex is a prescription medicine used along with diet to lower LDL cholesterol in adults.';

describe('gated values come only from clearly labelled sections (SAMPLE DATA)', () => {
  let site: Awaited<ReturnType<typeof startFixtureSite>>;
  const o = { allowPrivateForTests: true };
  beforeAll(async () => { site = await startFixtureSite(); });
  afterAll(async () => { await site.close(); });

  it('REGRESSION – sample safety page: the indication sentence is never taken as a warning', async () => {
    const r = await crawlPage(`${site.origin}/safety`, site.origin, { brand: 'Cardivex' }, o);
    if (!r.ok) throw new Error(r.reason);
    const all = Object.entries(r.page.evidence);
    const w = r.page.evidence['Drug.warning'];
    expect(w.value).not.toMatch(/LDL|along with diet/);
    expect(w.value).toMatch(/active liver disease/);
    expect(w.section).toBe('Important Safety Information');
    // "used along with diet to lower LDL cholesterol" maps to indication or to nothing, never to a warning.
    for (const [k, e] of all) if (/along with diet to lower LDL/.test(e.value)) expect(k).toMatch(/^ApprovedIndication\./);
  });

  it('an indication sentence under a Warnings heading is left out, and a warning under Indications too', () => {
    const v = gatedValues([seg('h2', 'Warnings'), seg('p', INDICATION), seg('h2', 'Indications and Usage'), seg('p', 'Do not take Cardivex if you are pregnant.')]);
    expect(v).toEqual([]);
  });

  it('a paragraph that reads as both indication and warning is unclear: empty', () => {
    const v = gatedValues([seg('h2', 'Important Safety Information'), seg('p', `${INDICATION} Do not take it if you have liver disease.`)]);
    expect(v.find((x) => x.key === 'Drug.warning')).toBeUndefined();
  });

  it('nearby sentences without a matching heading give nothing', () => {
    expect(gatedValues([seg('h1', 'About Cardivex'), seg('p', INDICATION), seg('p', 'Do not take Cardivex if you have liver disease.')])).toEqual([]);
    expect(gatedValues([seg('h2', 'Learn more about warnings for patients and caregivers in the brochure available here today')])).toEqual([]);
  });

  it('labelled block: "Warnings: …" in one paragraph', () => {
    const v = gatedValues([seg('p', 'Warnings: Cardivex may cause muscle problems. Tell your doctor about muscle pain.')]);
    expect(v).toEqual([expect.objectContaining({ key: 'Drug.warning', section: 'Warnings', value: expect.stringMatching(/^Cardivex may cause/) })]);
  });

  it('HCP dosing page: indication, dose, contraindication each from its own section; adverse reactions not a warning', async () => {
    const r = await crawlPage(`${site.origin}/hcp/dosing`, site.origin, { brand: 'Cardivex' }, o);
    if (!r.ok) throw new Error(r.reason);
    const e = r.page.evidence;
    expect(e['ApprovedIndication.name']).toMatchObject({ section: 'Indications and Usage', value: expect.stringMatching(/indicated as an adjunct to diet/) });
    expect(e['DoseSchedule.doseValue']).toMatchObject({ value: '10', section: 'Dosage and Administration' });
    expect(e['DoseSchedule.doseUnit'].value).toBe('mg');
    expect(e['DoseSchedule.frequency'].value).toBe('once daily');
    expect(e['MedicalContraindication.name']).toMatchObject({ value: 'Do not use CARDIVEX in patients with active liver disease.', section: 'Contraindications' });
    expect(e['Drug.warning']).toBeUndefined(); // "Adverse Reactions" is not a warnings section
    expect(findSections(r.page.segments).map((s) => s.kind)).toEqual(['indication', 'dosage', 'contraindication']);
  });
});
