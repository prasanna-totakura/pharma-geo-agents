// Local fixture site (fictional SAMPLE DATA) for crawl tests. Loopback is only reachable with allowPrivateForTests.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'site');

export async function startFixtureSite(opts: { slowMs?: number } = {}) {
  const server = http.createServer((req, res) => {
    const u = new URL(req.url ?? '/', 'http://x');
    const origin = `http://${req.headers.host}`;
    const send = (code: number, type: string, body: string) => setTimeout(() => { res.writeHead(code, { 'content-type': type }); res.end(body); }, opts.slowMs ?? 0);
    if (u.pathname === '/robots.txt') return send(200, 'text/plain', fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8').replace('Sitemap: /', `Sitemap: ${origin}/`));
    if (u.pathname === '/sitemap.xml') {
      const locs = ['/', '/safety', '/faq', '/savings', '/hcp/dosing', '/private/secret', '/login'].map((p) => `<url><loc>${origin}${p}</loc></url>`).join('');
      return send(200, 'application/xml', `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${locs}</urlset>`);
    }
    if (u.pathname === '/login') { res.writeHead(302, { location: '/account/login' }); return res.end(); }
    if (u.pathname === '/offsite') { res.writeHead(302, { location: 'https://elsewhere.example/' }); return res.end(); }
    if (u.pathname === '/to-metadata') { res.writeHead(302, { location: 'http://169.254.169.254/latest/meta-data/' }); return res.end(); }
    const file = u.pathname === '/' ? 'index.html' : `${u.pathname.replace(/^\//, '').replace(/\/$/, '')}.html`;
    const p = path.join(ROOT, file);
    if (!p.startsWith(ROOT) || !fs.existsSync(p)) return send(404, 'text/html', '<h1>Not found</h1>');
    return send(200, 'text/html; charset=utf-8', fs.readFileSync(p, 'utf8'));
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { origin, close: () => new Promise<void>((r) => server.close(() => r())) };
}
