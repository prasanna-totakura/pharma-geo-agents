// One command for a local demo:  npm run demo   (add  -- --dev  to use the dev server instead)
// 1. creates .env.local from .env.example if missing (with a random APP_PASSWORD, printed below)
// 2. sets up the Python crawler (.venv, first run only) and the embedded database in ./.data and loads the SAMPLE audit (fictional "Cardivex" site)
// 3. builds the app if needed and starts it on http://localhost:3000
// Works the same on Windows, macOS and Linux. Nothing here talks to a cloud service.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, statSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';
import { randomBytes } from 'node:crypto';

const root = process.cwd();
const dev = process.argv.includes('--dev');
const port = Number(process.env.PORT || 3000);
const require = createRequire(import.meta.url);

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 20 || (major === 20 && minor < 9)) { console.error(`Node ${process.versions.node} is too old. Install Node 22 LTS (20.9 or newer works).`); process.exit(1); }

// 1. .env.local
const envFile = path.join(root, '.env.local');
if (!existsSync(envFile)) {
  const pw = randomBytes(6).toString('base64url');
  writeFileSync(envFile, readFileSync(path.join(root, '.env.example'), 'utf8').replace(/^APP_PASSWORD=.*$/m, `APP_PASSWORD=${pw}`));
  console.log('Created .env.local (not committed). Add ANTHROPIC_API_KEY there if you want the optional AI assist.');
}
const env = Object.fromEntries(readFileSync(envFile, 'utf8').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
for (const [k, v] of Object.entries(env)) if (v && process.env[k] === undefined) process.env[k] = v;

// The embedded database allows one process at a time: refuse if something already serves the port.
const busy = await new Promise<boolean>((res) => { const s = net.connect({ port, host: '127.0.0.1' }, () => { s.end(); res(true); }); s.on('error', () => res(false)); });
if (busy) { console.error(`Port ${port} is in use. Stop the running app first (Ctrl+C in its terminal), then run npm run demo again.`); process.exit(1); }

// Python crawler: .venv with crawler/requirements.txt (first run only; re-run with npm run setup:crawler).
const venvPy = path.join(root, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
if (!existsSync(venvPy) || process.argv.includes('--setup')) {
  await new Promise<void>((res, rej) => {
    const p = spawn(process.execPath, ['scripts/setup-crawler.mjs'], { stdio: 'inherit', env: process.env });
    p.on('exit', (c) => (c === 0 ? res() : rej(new Error('Setting up the Python crawler failed (see above).'))));
  });
}

// 2. Database + sample data (seed replaces an earlier SAMPLE audit; your own audits are kept).
console.log(process.env.DATABASE_URL ? 'Using DATABASE_URL from .env.local.' : 'Setting up the local database in ./.data …');
await new Promise<void>((res, rej) => {
  const p = spawn(process.execPath, [require.resolve('tsx/cli'), 'scripts/seed-sample.ts'], { stdio: 'inherit', env: process.env });
  p.on('exit', (c) => (c === 0 ? res() : rej(new Error(`Loading the sample failed (exit ${c}).`))));
});

// 3. Build (only when sources changed) and start.
const next = require.resolve('next/dist/bin/next');
const run = (args: string[]) => new Promise<number>((res) => spawn(process.execPath, [next, ...args], { stdio: 'inherit', env: process.env }).on('exit', (c) => res(c ?? 1)));
const newest = (d: string): number => readdirSync(d, { withFileTypes: true }).reduce((m, e) => (e.name === 'node_modules' || e.name.startsWith('.') ? m : Math.max(m, e.isDirectory() ? newest(path.join(d, e.name)) : statSync(path.join(d, e.name)).mtimeMs)), 0);
if (!dev) {
  const built = path.join(root, '.next', 'BUILD_ID');
  const stale = !existsSync(built) || ['app', 'lib', 'components'].some((d) => newest(path.join(root, d)) > statSync(built).mtimeMs);
  if (stale) { console.log('Building the app (about a minute, first run only) …'); if ((await run(['build'])) !== 0) process.exit(1); }
}
console.log(`\n  Schema Intelligence → http://localhost:${port}\n  Password: ${process.env.APP_PASSWORD || '(none set: the gate is off in dev mode)'}   (from .env.local)\n  Stop with Ctrl+C.\n`);
process.exit(await run([dev ? 'dev' : 'start', '-p', String(port)]));
