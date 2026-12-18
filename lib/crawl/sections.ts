// Gated medical values come ONLY from a clearly labelled section of the page: a heading (h1–h4) or a
// labelled block ("Warnings: …") whose whole label matches a known section name. Each paragraph in the
// section is then checked: an indication sentence is never taken as a warning and the reverse. When
// the match is unclear the value is left empty — empty is the correct result, never a guess.
import type { Segment } from './extract';

export type SectionKind = 'warning' | 'indication' | 'contraindication' | 'dosage';

const HEAD: Record<SectionKind, RegExp> = {
  warning: /^(?:warnings?(?: and precautions)?|boxed warning|(?:(?:approved uses?|indications?(?: and usage)?) and )?important safety information(?: and (?:approved uses?|indications?))?|(?:what are the )?(?:possible|serious|common|most common) side effects(?: of [\w®™ -]+)?\??|what is the most important information i should know about [\w®™ -]+\??)$/i,
  indication: /^(?:indications?(?: and usage)?|approved uses?|what is [\w®™ -]+ used for\??|what is [\w®™-]+(?: \([\w -]+\))?\??|uses)$/i,
  contraindication: /^contraindications?$/i,
  dosage: /^(?:dosage(?: and administration)?|dosing(?: and administration)?|recommended dos(?:e|age|ing)|how (?:should i|do i|to) take [\w®™ -]+\??)$/i,
};
/** Sentence describes what the medicine is approved / used for. */
export const INDICATION_RE = /\b(?:is a prescription (?:medicine|medication|drug)(?: that is)? used|(?:is|are) indicated (?:for|to|as|in)|used (?:along with|together with|in combination with|with diet|to treat|to lower|to reduce|to prevent|for the treatment)|(?:is|are) approved (?:for|to))\b/i;
/** Sentence states a warning, precaution or risk. */
export const WARNING_RE = /\b(?:do not (?:take|use|start|stop)|don't (?:take|use)|should not (?:take|use|be used)|may cause|can cause|could cause|serious|tell your (?:doctor|healthcare provider)|stop taking|call your (?:doctor|healthcare provider)|increased risk|warnings?|boxed|contraindicated|allerg\w*|bleeding|liver (?:problems|disease|damage)|muscle (?:pain|problems|weakness)|side effects?)\b/i;
const CONTRA_RE = /\b(?:do not (?:take|use)|contraindicated|should not (?:take|use|be used))\b/i;
const DOSE_RE = /\b(\d+(?:\.\d+)?)\s*(mg|mcg|g|mL)\b[^.]{0,60}?\b(once|twice|two times|three times|every \d+ hours)(?: (?:daily|a day|per day))?/i;

const label = (t: string) => t.replace(/[®™:*]+/g, '').replace(/\s+/g, ' ').trim();
const kindOf = (t: string): SectionKind | null => {
  const l = label(t);
  if (l.length > 90) return null;
  return (Object.keys(HEAD) as SectionKind[]).find((k) => HEAD[k].test(l)) ?? null;
};
const isHeading = (s: Segment) => /^h[1-6]$/.test(s.tag) || s.tag === 'dt';
/** Heading level (dt counts as a level-5 label). A section runs until a heading of the same or a higher level. */
const level = (s: Segment) => (s.tag === 'dt' ? 5 : Number(s.tag.slice(1)) || 9);

export type Section = { kind: SectionKind; heading: string; selector: string; content: Segment[] };

/** Sections whose heading or label matches a known name, with the paragraphs up to the next heading. */
export function findSections(segs: Segment[]): Section[] {
  const out: Section[] = [];
  segs.forEach((s, i) => {
    if (isHeading(s)) {
      const kind = kindOf(s.text);
      if (!kind) return;
      const content: Segment[] = [];
      // Sub-headings (e.g. "What are the possible side effects?" under "Important Safety Information") stay in the section.
      for (const n of segs.slice(i + 1)) { if ((isHeading(n) && level(n) <= level(s)) || /footer/.test(n.selector) || content.length >= 16) break; if (!isHeading(n)) content.push(n); }
      out.push({ kind, heading: label(s.text), selector: s.selector, content });
      return;
    }
    // Labelled block: "Warnings: Do not take …" in one paragraph.
    const m = s.text.match(/^([A-Za-z ®™]{4,60}?)\s*[:–—-]\s+(.{10,})$/);
    const kind = m && kindOf(m[1]);
    if (m && kind) out.push({ kind, heading: label(m[1]), selector: s.selector, content: [{ ...s, text: m[2] }] });
  });
  return out;
}

export type GatedValue = { key: string; value: string; selector: string; section: string };

/** Gated values from matching sections only. A paragraph that reads as both kinds is skipped (unclear). */
export function gatedValues(segs: Segment[]): GatedValue[] {
  const out: GatedValue[] = [];
  const add = (key: string, sec: Section, parts: Segment[]) => {
    if (!parts.length || out.some((o) => o.key === key)) return;
    out.push({ key, value: parts.slice(0, 3).map((p) => p.text).join(' '), selector: parts[0].selector, section: sec.heading });
  };
  for (const sec of findSections(segs)) {
    const ind = (p: Segment) => INDICATION_RE.test(p.text), warn = (p: Segment) => WARNING_RE.test(p.text);
    if (sec.kind === 'warning') add('Drug.warning', sec, sec.content.filter((p) => warn(p) && !ind(p)));
    if (sec.kind === 'indication') add('ApprovedIndication.name', sec, sec.content.filter((p) => ind(p) && !warn(p)));
    if (sec.kind === 'contraindication') add('MedicalContraindication.name', sec, sec.content.filter((p) => CONTRA_RE.test(p.text) && !ind(p)));
    if (sec.kind === 'dosage') {
      const hit = sec.content.map((p) => ({ p, m: p.text.match(DOSE_RE) })).find((x) => x.m && !ind(x.p) && !WARNING_RE.test(x.p.text));
      if (hit?.m && !out.some((o) => o.key.startsWith('DoseSchedule.'))) {
        const base = { selector: hit.p.selector, section: sec.heading };
        out.push({ key: 'DoseSchedule.doseValue', value: hit.m[1], ...base }, { key: 'DoseSchedule.doseUnit', value: hit.m[2], ...base },
          { key: 'DoseSchedule.frequency', value: hit.m[0].slice(hit.m[0].toLowerCase().indexOf(hit.m[3].toLowerCase())), ...base });
      }
    }
  }
  return out;
}
