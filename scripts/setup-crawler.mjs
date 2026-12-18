// Sets up the Python crawler:  npm run setup:crawler
// Creates ./.venv with Python 3.10+ and installs crawler/requirements.txt (open-source: httpx, lxml, protego,
// extruct, w3lib). Works on Windows, macOS and Linux. Safe to run again (it only installs what is missing).
// Use another interpreter with PYTHON=/path/to/python3 npm run setup:crawler
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const win = process.platform === 'win32';
const venvPy = path.join(root, '.venv', win ? 'Scripts' : 'bin', win ? 'python.exe' : 'python');

const version = (cmd, args = []) => {
  const r = spawnSync(cmd, [...args, '-c', 'import sys; print("%d.%d" % sys.version_info[:2])'], { encoding: 'utf8', windowsHide: true });
  if (r.status !== 0) return null;
  const [maj, min] = r.stdout.trim().split('.').map(Number);
  return maj === 3 && min >= 10 ? `${maj}.${min}` : null;
};

if (!existsSync(venvPy)) {
  const candidates = [process.env.PYTHON && [process.env.PYTHON, []], win && ['py', ['-3']], ['python3', []], ['python', []]].filter(Boolean);
  const found = candidates.find(([c, a]) => version(c, a));
  if (!found) {
    console.error('Python 3.10 or newer was not found. Install it from https://www.python.org/downloads/ (on Windows tick "Add python.exe to PATH"), then run: npm run setup:crawler');
    process.exit(1);
  }
  console.log(`Creating .venv with ${found[0]} ${found[1].join(' ')} (Python ${version(...found)}) …`);
  const r = spawnSync(found[0], [...found[1], '-m', 'venv', '.venv'], { stdio: 'inherit', windowsHide: true });
  if (r.status !== 0) { console.error('Could not create .venv (on Debian/Ubuntu: sudo apt install python3-venv).'); process.exit(1); }
}
console.log('Installing the Python crawler packages (crawler/requirements.txt) …');
const pip = spawnSync(venvPy, ['-m', 'pip', 'install', '--disable-pip-version-check', '-q', '-r', path.join('crawler', 'requirements.txt')], { stdio: 'inherit', windowsHide: true });
if (pip.status !== 0) { console.error('pip install failed. Check the network connection (pypi.org) and run npm run setup:crawler again.'); process.exit(1); }
const ok = spawnSync(venvPy, ['-c', 'import crawler.__main__'], { cwd: root, encoding: 'utf8', windowsHide: true });
if (ok.status !== 0) { console.error(`The crawler does not import:\n${ok.stderr}`); process.exit(1); }
console.log('Python crawler ready (.venv).');
