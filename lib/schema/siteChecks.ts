// Site-level checks (Part E, library Part 27 X7 and X16). Pure: no network, no DB.
import RULES from '@/config/rules.json';
import { validatorLevel, validatorReason } from './severity';
import type { Severity } from './types';

const C = RULES.checker;
export type SiteIssue = { rule: 'ai-crawlers-blocked' | 'tag-manager-only'; level: Severity; message: string; reason: string; antiPattern: 'X7' | 'X16' };

/** robots.txt groups: user-agent lines followed by rules. Returns the AI crawlers that may not fetch "/". */
export function blockedAiCrawlers(robotsTxt: string): string[] {
  const groups: { agents: string[]; disallowAll: boolean; allowRoot: boolean }[] = [];
  let cur: (typeof groups)[number] | null = null, lastWasAgent = false;
  for (const raw of robotsTxt.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const [k, v] = [m[1].toLowerCase(), m[2].trim()];
    if (k === 'user-agent') {
      if (!cur || !lastWasAgent) { cur = { agents: [], disallowAll: false, allowRoot: false }; groups.push(cur); }
      cur.agents.push(v.toLowerCase()); lastWasAgent = true;
    } else if (cur) {
      lastWasAgent = false;
      if (k === 'disallow' && v === '/') cur.disallowAll = true;
      if (k === 'allow' && v === '/') cur.allowRoot = true;
    }
  }
  const forAgent = (a: string) => groups.find((g) => g.agents.includes(a.toLowerCase())) ?? groups.find((g) => g.agents.includes('*'));
  return C.aiCrawlers.filter((a) => { const g = forAgent(a); return !!g && g.disallowAll && !g.allowRoot; });
}

/** X16 and X7 for one audit. `pages`: per crawled page, whether a tag manager loads and how many JSON-LD blocks the HTML has. */
export function siteIssues(robotsTxt: string | undefined, pages: { tagManager?: boolean; ldBlocks: number }[]): SiteIssue[] {
  const out: SiteIssue[] = [];
  const blocked = robotsTxt ? blockedAiCrawlers(robotsTxt) : [];
  if (blocked.length) {
    const level = validatorLevel('ai-crawlers-blocked', 'medium');
    out.push({ rule: 'ai-crawlers-blocked', level, antiPattern: 'X16', reason: validatorReason('ai-crawlers-blocked', level, 'crawl', 'robots.txt', false),
      message: `robots.txt blocks AI search crawlers from the whole site: ${blocked.join(', ')}. The brand may be missing from AI answers, and third parties then define it.` });
  }
  if (pages.length && pages.every((p) => p.ldBlocks === 0) && pages.some((p) => p.tagManager)) {
    const level = validatorLevel('tag-manager-only', 'medium');
    out.push({ rule: 'tag-manager-only', level, antiPattern: 'X7', reason: validatorReason('tag-manager-only', level, 'crawl', 'JSON-LD', false),
      message: 'No page has JSON-LD in its HTML, but a tag manager loads. If the schema is added only through the tag manager, many AI crawlers do not see it: put JSON-LD in the page HTML.' });
  }
  return out;
}
