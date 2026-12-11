// Visit every hash route and report console errors, page errors and failed requests.
// Usage: node scripts/check-routes.cjs http://localhost:3000
//        node scripts/check-routes.cjs https://your-app.vercel.app
const { chromium } = require('playwright');

(async () => {

const base = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');
const routes = ['dashboard', 'new-audit', 'projects', 'projects/A-1201', 'generator', 'validator',
  'pharma-repository', 'competitors'];

const browser = await chromium.launch();
let failures = 0;
for (const route of routes) {
  const page = await browser.newPage();
  const problems = [];
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  page.on('requestfailed', r => problems.push('requestfailed: ' + r.url()));
  page.on('response', r => { if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`); });
  try {
    await page.goto(`${base}/#${route}`, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(300);
  } catch (e) { problems.push('navigation: ' + e.message); }
  console.log(`${problems.length ? 'FAIL' : 'ok  '} #${route}`);
  problems.forEach(p => console.log('     ' + p));
  failures += problems.length ? 1 : 0;
  await page.close();
}
await browser.close();
console.log(failures ? `\n${failures} route(s) with problems` : '\nAll routes loaded without errors');
process.exit(failures ? 1 : 0);
})();
