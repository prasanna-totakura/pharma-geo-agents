'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from './Icon';

type Item = { sec?: string; href: string; label: string; icon: string };

export function Nav({ competitors }: { competitors: boolean }) {
  const path = usePathname();
  const items: Item[] = [
    { sec: 'Workspace', href: '/', label: 'Dashboard', icon: 'dash' },
    { href: '/audits/new', label: 'New audit', icon: 'scan' },
    { href: '/audits', label: 'Projects', icon: 'file' },
    { sec: 'Schema tools', href: '/generator', label: 'Schema Generator', icon: 'code' },
    { href: '/validator', label: 'Schema Validator', icon: 'shield' },
    { sec: 'Reference', href: '/repository', label: 'Pharma Schema Repository', icon: 'lib' },
    ...(competitors ? [{ sec: 'Optional', href: '/competitors', label: 'Competitor Analysis', icon: 'users' }] : []),
  ];
  const on = (h: string) => (h === '/' ? path === '/' : h === '/audits' ? path === '/audits' || (/^\/audits\/(?!new)/.test(path)) : path.startsWith(h));
  return (
    <nav className="nav" id="nav">
      {items.map((it) => (
        <div key={it.href}>
          {it.sec && <div className="navsec">{it.sec}</div>}
          <Link href={it.href} className={on(it.href) ? 'on' : ''}><Icon name={it.icon} />{it.label}</Link>
        </div>
      ))}
    </nav>
  );
}
