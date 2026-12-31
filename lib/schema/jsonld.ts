// JSON-LD helpers: parse, walk nodes, path get/set/delete.
export type Path = (string | number)[];
export type JsonObj = Record<string, unknown>;
export type NodeRef = { n: JsonObj; path: Path };

export const SCRIPT_RE = /<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/i;

export function extractScript(text: string): { body: string; extracted: boolean } {
  const m = text.match(SCRIPT_RE);
  return m ? { body: m[1].trim(), extracted: true } : { body: text.trim(), extracted: false };
}

export const typesOf = (n: unknown): string[] =>
  n && typeof n === 'object' && !Array.isArray(n)
    ? ([] as unknown[]).concat((n as JsonObj)['@type'] ?? []).map((t) => String(t).replace(/^https?:\/\/schema\.org\//, ''))
    : [];

/** Every object with @type or @id, depth-first, with its path. */
export function nodesOf(o: unknown): NodeRef[] {
  const out: NodeRef[] = [];
  const walk = (x: unknown, path: Path) => {
    if (Array.isArray(x)) x.forEach((y, i) => walk(y, [...path, i]));
    else if (x && typeof x === 'object') {
      const n = x as JsonObj;
      if (n['@type'] != null || n['@id'] != null) out.push({ n, path });
      for (const k of Object.keys(n)) if (k !== '@context') walk(n[k], [...path, k]);
    }
  };
  walk(o, []);
  return out;
}

/** Top-level entities: @graph members, array members, or the root object. */
export function topNodes(o: unknown): JsonObj[] {
  if (!o || typeof o !== 'object') return [];
  if (Array.isArray(o)) return o.flatMap(topNodes);
  const g = (o as JsonObj)['@graph'];
  if (Array.isArray(g)) return g.filter((x): x is JsonObj => !!x && typeof x === 'object');
  return [o as JsonObj];
}

export const isRef = (n: unknown): n is { '@id': string } =>
  !!n && typeof n === 'object' && !Array.isArray(n) && typeof (n as JsonObj)['@id'] === 'string' && Object.keys(n as JsonObj).length === 1;

export function getAt(o: unknown, path: Path): unknown {
  return path.reduce<unknown>((a, k) => (a == null ? a : (a as Record<string | number, unknown>)[k]), o);
}
export function delAt(o: unknown, path: Path) {
  const par = getAt(o, path.slice(0, -1));
  const k = path[path.length - 1];
  if (Array.isArray(par)) par.splice(Number(k), 1);
  else if (par && typeof par === 'object') delete (par as JsonObj)[k as string];
}
export function setAt(o: unknown, path: Path, v: unknown) {
  if (!path.length) return;
  const par = getAt(o, path.slice(0, -1));
  if (par && typeof par === 'object') (par as Record<string | number, unknown>)[path[path.length - 1]] = v;
}

export const showPath = (p: Path) => p.join(' › ');
export const pretty = (o: unknown) => JSON.stringify(o, null, 2);
