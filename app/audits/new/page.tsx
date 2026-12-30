'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/Icon';
import RULES from '@/config/rules.json';

const SITE_TYPES = Object.entries(RULES.siteTypes).map(([k, v]) => [k, v.label] as const);

type Mode = 'domain' | 'single' | 'list' | 'sitemap';
const SCOPE: Record<Mode, string> = { domain: 'Full Domain', single: 'Single Page', list: 'URL List', sitemap: 'Sitemap' };
const HELP: Record<Mode, string> = {
  domain: 'Audits public pages found in the sitemap you give, the sitemaps listed in robots.txt, /sitemap.xml and the links on the homepage, up to the page limit.',
  single: 'Audits one page. Use it for a quick check before publishing.',
  list: 'Audits up to 50 URLs that you enter, one per line.',
  sitemap: 'Audits only the pages listed in the sitemap you give, up to the page limit.',
};
const host = (s: string) => s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
const withScheme = (s: string) => (/^https?:\/\//i.test(s.trim()) ? s.trim() : `https://${s.trim()}`);

export default function NewAudit() {
  const r = useRouter();
  const [mode, setMode] = useState<Mode>('domain');
  const [name, setName] = useState('');
  const [market, setMarket] = useState('United States');
  const [siteType, setSiteType] = useState('auto');
  const [domains, setDomains] = useState('');
  const [page, setPage] = useState('');
  const [list, setList] = useState('');
  const [sitemap, setSitemap] = useState('');
  const [limit, setLimit] = useState(5);
  const [brand, setBrand] = useState(''); const [molecule, setMolecule] = useState(''); const [org, setOrg] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);

  const doms = domains.split(/[\s,]+/).map(host).filter(Boolean);
  const inScope = (u: string) => { const h = host(u); return doms.some((d) => h === d || h.endsWith(`.${d}`)); };
  const sitemapDefault = doms[0] ? `https://www.${doms[0]}/sitemap.xml` : '';

  async function commit(run: boolean) {
    setErr('');
    if (!doms.length) return setErr('Enter at least one domain in scope.');
    const urls = list.split(/\s+/).filter(Boolean);
    let startUrl = '';
    if (mode === 'single') { if (!page.trim()) return setErr('Enter the page URL.'); if (!inScope(page)) return setErr('Page URL: outside the domains in scope.'); startUrl = page; }
    if (mode === 'list') {
      if (!urls.length) return setErr('Enter at least one URL.');
      if (urls.length > 50) return setErr('Enter no more than 50 URLs.');
      const out = urls.filter((u) => !inScope(u)); if (out.length) return setErr(`URLs to audit: ${out.length} outside the domains in scope (${out.slice(0, 2).join(', ')}).`);
      startUrl = urls[0];
    }
    const sm = sitemap.trim() || sitemapDefault;
    if (mode === 'domain' || mode === 'sitemap') { if (!inScope(sm)) return setErr('Sitemap URL: outside the domains in scope.'); startUrl = `https://${new URL(withScheme(sm)).hostname}/`; }
    setBusy(true);
    const res = await fetch('/api/audits', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
      name: name.trim() || `${brand.trim() || doms[0]} – ${SCOPE[mode].toLowerCase()}`, mode, startUrl, urls: mode === 'list' ? urls : undefined, pageLimit: mode === 'single' ? 1 : limit, draft: !run,
      profile: { brand, molecule, organisation: org, market, siteType: siteType === 'auto' ? undefined : siteType, domains: doms, sitemapUrl: mode === 'domain' || mode === 'sitemap' ? sm : undefined },
    }) });
    const j = await res.json(); setBusy(false);
    if (!res.ok) return setErr(j.error ?? 'Could not create the audit.');
    r.push(run ? `/audits/${j.id}?start=1` : `/audits/${j.id}`);
  }

  return (
    <div className="wrap hub hub-setup">
      <div className="hub-head"><div><h1>New audit</h1><p className="muted">Define the domain and scope. The audit is saved to Projects and its results appear on the Dashboard when complete.</p></div></div>
      <form className="card" aria-label="Audit setup" onSubmit={(e) => { e.preventDefault(); commit(true); }} style={{ maxWidth: 900 }}>
        <h3 className="fsec">1. Project details</h3>
        <div className="row">
          <label className="f" style={{ flex: '2 1 240px' }}>Project name <span className="hint">Optional. A name is generated if left blank</span><input className="i" placeholder="e.g. Brand US – Q1 baseline" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="f">Market <span className="hint">&nbsp;</span><select className="i" value={market} onChange={(e) => setMarket(e.target.value)}>{['United States', 'United Kingdom', 'Germany'].map((m) => <option key={m}>{m}</option>)}</select></label>
          <label className="f">Site type <span className="hint">Sets which rule categories apply</span><select className="i" aria-label="Site type" value={siteType} onChange={(e) => setSiteType(e.target.value)}>
            <option value="auto">Auto (detect from the pages)</option>
            {SITE_TYPES.map(([k, l]) => <option key={k} value={k}>{l} ({k})</option>)}
          </select></label>
        </div>
        <h3 className="fsec">2. Domain and scope</h3>
        <label className="f">Domains in scope <span className="hint">Only URLs on these domains are retrieved. Separate multiple domains with commas</span><input className="i" placeholder="example.com" value={domains} onChange={(e) => { setDomains(e.target.value); setErr(''); }} /></label>
        <div className="flab" style={{ margin: '16px 0 6px' }}>Audit scope</div>
        <div className="seg" role="group" aria-label="Audit scope">{(Object.keys(SCOPE) as Mode[]).map((m) => <button type="button" key={m} aria-pressed={mode === m} className={mode === m ? 'on' : ''} onClick={() => { setMode(m); setErr(''); }}>{SCOPE[m]}</button>)}</div>
        <p className="small muted" style={{ margin: '8px 0 0' }}>{HELP[mode]}</p>
        <div style={{ marginTop: 12 }}>
          {mode === 'single' && <label className="f">Page URL<input className="i" value={page} onChange={(e) => { setPage(e.target.value); setErr(''); }} placeholder={doms[0] ? `https://www.${doms[0]}/` : 'https://www.example.com/'} /></label>}
          {mode === 'list' && <label className="f">URLs to audit <span className="hint">One per line, up to 50, within the domains in scope</span><textarea className="i" rows={6} style={{ font: '13px var(--mono)' }} value={list} onChange={(e) => { setList(e.target.value); setErr(''); }} /></label>}
          {(mode === 'domain' || mode === 'sitemap') && <div className="row">
            <label className="f" style={{ flex: '3 1 320px' }}>Sitemap URL <span className="hint">{mode === 'domain' ? 'Optional. robots.txt sitemaps, /sitemap.xml and homepage links are also used' : 'Only the pages in this sitemap are audited'}</span><input className="i" value={sitemap} placeholder={sitemapDefault || 'https://www.example.com/sitemap.xml'} onChange={(e) => { setSitemap(e.target.value); setErr(''); }} /></label>
            <label className="f">Page limit<input className="i" type="number" min={1} max={200} value={limit} onChange={(e) => setLimit(Number(e.target.value))} /></label></div>}
        </div>
        <h3 className="fsec">3. Brand profile</h3>
        <p className="small muted" style={{ marginTop: -6 }}>Approved values used to pre-fill schema properties. They are labelled “Pre-filled” in the Schema Generator. Leave blank to use only what the pages show.</p>
        <div className="row">
          <label className="f">Brand name<input className="i" value={brand} onChange={(e) => setBrand(e.target.value)} /></label>
          <label className="f">Generic name (INN)<input className="i" value={molecule} onChange={(e) => setMolecule(e.target.value)} /></label>
          <label className="f">Organisation<input className="i" value={org} onChange={(e) => setOrg(e.target.value)} /></label>
        </div>
        <div className="note" style={{ marginTop: 14 }}>Only public pages on the domains in scope are audited. Pages blocked by robots.txt, pages set to noindex and pages behind a login are skipped. No credentials are sent, and private or internal addresses are refused. Page text is treated as data, never as instructions.</div>
        <div role="alert">{err && <div className="msg err" style={{ marginTop: 12 }}>{err}</div>}</div>
        <div className="gacts end" style={{ marginTop: 14 }}>
          <button type="button" className="btn" disabled={busy} onClick={() => commit(false)}>Save as draft</button>
          <button className="btn pri" disabled={busy}><Icon name="scan" />{busy ? 'Creating…' : 'Start audit'}</button>
        </div>
      </form>
    </div>
  );
}
