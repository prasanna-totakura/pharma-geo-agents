import './globals.css';
import './app.css';
import type { Metadata } from 'next';
import { Nav } from '@/components/Nav';
import { SignOut } from '@/components/SignOut';
import { config } from '@/lib/config';
import { gateMode } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Schema Intelligence',
  description: 'Pharma structured-data audit, generation and validation. Human review required.',
  icons: { icon: '/favicon.svg' },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const gate = gateMode();
  return (
    <html lang="en">
      <body>
        <div className="app">
          <aside className="side" aria-label="Main navigation">
            <div className="brand"><span className="hex" aria-hidden="true" /><div><b>Schema Intelligence</b><small>Pharma structured data</small></div></div>
            <Nav competitors={config.competitorsEnabled()} />
            <div className="sidefoot">
              {config.llmEnabled() ? <>AI assist on · model <span className="mono">{config.model()}</span></> : <>AI assist off · rules only (no API key)</>}
              {gate === 'off' && <div className="gatewarn">Password gate off: set APP_PASSWORD</div>}
            </div>
          </aside>
          <div className="main">
            <header className="topbar">
              <div className="ctx"><span className="cstat">Human review required · nothing is published automatically</span></div>
              {gate === 'on' && <SignOut />}
            </header>
            <main id="view" tabIndex={-1}>{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
