'use client';
// A card that opens the "How this score is calculated" pop-up inside it when clicked anywhere.
import type { ReactNode } from 'react';

export function HowCard({ className, children }: { className: string; children: ReactNode }) {
  const open = (el: HTMLElement) => (el.querySelector('.howbtn') as HTMLButtonElement | null)?.click();
  return (
    <div className={`${className} kclick`} role="button" tabIndex={0} title="How this score is calculated"
      onClick={(e) => { const t = e.target as HTMLElement; if (e.currentTarget.contains(t) && !t.closest('.howbtn')) open(e.currentTarget); }}
      onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) open(e.currentTarget); }}>
      {children}
    </div>
  );
}
