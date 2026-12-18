// Bridge to the Python crawler (crawler/, open source: httpx, lxml, protego, extruct). One long-lived worker
// process speaks JSON lines on stdin/stdout; it is started on first use and restarted if it exits.
// Server-only. Page text that comes back is untrusted data, never instructions.
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

export class CrawlerSetupError extends Error {
  constructor(msg: string) { super(msg); this.name = 'CrawlerSetupError'; }
}

type Reply = { id: number; ok: boolean; result?: unknown; error?: string; [k: string]: unknown };
type Worker = { child: ChildProcess; pending: Map<number, { resolve: (r: Reply) => void; reject: (e: Error) => void; timer: NodeJS.Timeout }>; nextId: number; stderr: string[] };
const G = globalThis as typeof globalThis & { __pyCrawler?: Worker };

/** The Python interpreter: PYTHON_CRAWLER, else the project's .venv (Windows or macOS/Linux layout). */
export function pythonPath(): string {
  const env = process.env.PYTHON_CRAWLER?.trim();
  if (env) return env;
  const root = process.cwd();
  const candidates = [path.join(root, '.venv', 'bin', 'python'), path.join(root, '.venv', 'Scripts', 'python.exe')];
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new CrawlerSetupError('The Python crawler is not set up. Run "npm run setup:crawler" (creates .venv and installs crawler/requirements.txt), then try again.');
  return found;
}

function start(): Worker {
  const child = spawn(pythonPath(), ['-m', 'crawler'], {
    cwd: process.cwd(), stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
    env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1', PYTHONDONTWRITEBYTECODE: '1' },
  });
  const w: Worker = { child, pending: new Map(), nextId: 1, stderr: [] };
  readline.createInterface({ input: child.stdout! }).on('line', (line) => {
    let msg: Reply;
    try { msg = JSON.parse(line); } catch { return; }
    const p = w.pending.get(msg.id);
    if (!p) return;
    w.pending.delete(msg.id); clearTimeout(p.timer); p.resolve(msg);
  });
  child.stderr!.on('data', (d: Buffer) => { w.stderr.push(d.toString()); if (w.stderr.length > 20) w.stderr.shift(); });
  const fail = (why: string) => {
    if (G.__pyCrawler === w) G.__pyCrawler = undefined;
    for (const p of w.pending.values()) { clearTimeout(p.timer); p.reject(new CrawlerSetupError(why)); }
    w.pending.clear();
  };
  child.on('error', (e) => fail(`The Python crawler could not start (${e.message}). Run "npm run setup:crawler".`));
  child.on('exit', (code) => {
    const err = w.stderr.join('').trim().split('\n').slice(-3).join(' ');
    fail(`The Python crawler stopped (exit ${code})${err ? `: ${err}` : ''}. If packages are missing, run "npm run setup:crawler".`);
  });
  // Do not keep Node alive just for the idle worker; pending requests hold a timer that does.
  child.unref();
  for (const s of [child.stdin, child.stdout, child.stderr] as unknown as { unref?: () => void }[]) s?.unref?.();
  return w;
}

/** Send one command to the worker. Rejects with CrawlerSetupError if Python is missing or the worker dies. */
export async function callPython(cmd: string, args: Record<string, unknown> = {}, timeoutMs = 90_000): Promise<Reply> {
  const w = (G.__pyCrawler ??= start());
  const id = w.nextId++;
  return new Promise<Reply>((resolve, reject) => {
    const timer = setTimeout(() => { w.pending.delete(id); reject(new Error(`The Python crawler did not answer within ${timeoutMs / 1000} s.`)); }, timeoutMs);
    w.pending.set(id, { resolve, reject, timer });
    w.child.stdin!.write(JSON.stringify({ id, cmd, args }) + '\n', (e) => { if (e) { clearTimeout(timer); w.pending.delete(id); reject(new CrawlerSetupError(`The Python crawler is not available (${e.message}).`)); } });
  }).then((r) => {
    if (r.error) throw new Error(`Python crawler error: ${r.error}`);
    return r;
  });
}

/** Stop the worker (scripts call this before exiting). */
export function stopPython() {
  const w = G.__pyCrawler;
  G.__pyCrawler = undefined;
  w?.child.stdin?.end();
}

/** WHATWG-normalise a URL returned by Python ("" if invalid), so it compares equal to URLs built in TypeScript. */
export const normUrl = (u: string | undefined | null) => { try { return u ? new URL(u).toString() : ''; } catch { return ''; } };
