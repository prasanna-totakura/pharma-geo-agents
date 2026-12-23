'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** Render overlays at the end of <body>, so they never inherit the styles of the element that opened them
 *  (for example the white text of the purple Schema health card). */
function Portal({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return ready ? createPortal(children, document.body) : null;
}

/** Modal dialog (final UI `modal()`): Escape and the scrim close it. */
export function Modal({ title, onClose, children, actions, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; actions?: ReactNode; wide?: boolean }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
  return (
    <Portal>
      <div className="scrim on" onClick={onClose} />
      <div className={`modal on${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
        <div className="mh"><h2>{title}</h2><button className="x" aria-label="Close" onClick={onClose}>×</button></div>
        <div className="mb" id="mBody">{children}</div>
        {actions && <div className="mf">{actions}</div>}
      </div>
    </Portal>
  );
}

/** Right-hand drawer (final UI `drawer()`). */
export function Drawer({ title, onClose, children }: { title: ReactNode; onClose: () => void; children: ReactNode }) {
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
  return (
    <Portal>
      <div className="scrim on" onClick={onClose} />
      <aside className="drawer on" role="dialog" aria-modal="true">
        <div className="dh"><div style={{ flex: 1, minWidth: 0 }}>{title}</div><button className="x" aria-label="Close" onClick={onClose}>×</button></div>
        <div className="db">{children}</div>
      </aside>
    </Portal>
  );
}

/** Syntax-highlighted JSON (final UI `hl()`); escapes the text first. */
export function JsonBlock({ text }: { text: string }) {
  let pretty = text;
  try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch { /* show as is */ }
  const esc = pretty.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const html = esc.replace(/(&quot;[^&]*?&quot;)(\s*:)/g, '<span class="jk">$1</span>$2').replace(/:\s(&quot;.*?&quot;)/g, ': <span class="js">$1</span>').replace(/:\s(-?\d+\.?\d*)/g, ': <span class="jn">$1</span>');
  return <pre className="json" dangerouslySetInnerHTML={{ __html: html }} />;
}
