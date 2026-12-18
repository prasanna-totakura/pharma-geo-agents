'use client';
import type { Delta } from '@/lib/schema/delta';

const L: Record<Delta['kind'], [string, string]> = { entity: ['a', 'New entity'], retype: ['c', 'Type changed'], add: ['a', 'Added'], change: ['c', 'Changed'], remove: ['r', 'Removed'], drop: ['r', 'Entity removed'] };

export function DeltaList({ d }: { d: Delta[] | null }) {
  if (!d) return <p className="small muted" style={{ margin: '6px 0 0' }}>The proposed JSON-LD does not parse.</p>;
  if (!d.length) return <p className="small muted" style={{ margin: '6px 0 0' }}>No differences.</p>;
  return (
    <ul className="dlist">{d.map((x, i) => (
      <li key={i} className={`dl-${L[x.kind][0]}`}><span className="dk">{L[x.kind][1]}</span><span><b className="mono">{x.ty}{'p' in x ? `.${x.p}` : ''}</b>{' '}
        <span className="muted">{x.kind === 'entity' ? `(${x.n} propert${x.n === 1 ? 'y' : 'ies'})` : x.kind === 'retype' ? `from ${x.from}` : x.kind === 'add' ? `= ${x.to}` : x.kind === 'change' ? `${x.from} → ${x.to}` : x.kind === 'remove' ? `was ${x.from}` : ''}</span></span></li>))}
    </ul>
  );
}
