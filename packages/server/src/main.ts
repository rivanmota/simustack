import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { ProjectConfig, ServiceConfig, EndpointConfig, ResponseDef, RespondStep } from '@simustack/engine/types';

type Params = Record<string, string>;
interface Ctx { params: Params; query: Record<string, unknown>; body: unknown; headers: Record<string, unknown>; state: Record<string, unknown> }

const sample = fileURLToPath(new URL('./sample-project.json', import.meta.url));
const config: ProjectConfig = JSON.parse(readFileSync(process.argv[2] ?? sample, 'utf8'));

/** Returns params if `pattern` (e.g. /accounts/:id) matches `path`, else null. */
function matchPath(pattern: string, path: string): Params | null {
  const a = pattern.split('/').filter(Boolean);
  const b = path.split('/').filter(Boolean);
  if (a.length !== b.length) return null;
  const params: Params = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) params[a[i].slice(1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

/** More literal segments win; ties broken by endpoint id so matching is deterministic. */
function specificity(e: EndpointConfig): number {
  return e.path.split('/').filter((s) => s && !s.startsWith(':')).length;
}

function lookup(root: unknown, path: string): unknown {
  let cur: any = root;
  for (const key of path.split('.')) {
    if (cur == null || !Object.prototype.hasOwnProperty.call(cur, key)) return undefined;
    cur = cur[key];
  }
  return cur;
}

/** Safe template substitution: only dotted lookups, no code execution. */
function render(v: unknown, ctx: Record<string, unknown>): unknown {
  if (typeof v === 'string') {
    const whole = v.match(/^\{\{\s*([\w.]+)\s*\}\}$/);
    if (whole) return lookup(ctx, whole[1]);
    return v.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, p) => String(lookup(ctx, p) ?? ''));
  }
  if (Array.isArray(v)) return v.map((x) => render(x, ctx));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, render(x, ctx)]));
  return v;
}

const stores = new Map<string, Map<string, any>>(); // per-service in-memory state
let nextId = 1;

const app = Fastify();
app.removeAllContentTypeParsers();
app.addContentTypeParser('*', { parseAs: 'string' }, (_r, body, done) => {
  try { done(null, body ? JSON.parse(body as string) : undefined); } catch (e) { done(e as Error); }
});

const uiDir = fileURLToPath(new URL('../../web/dist/', import.meta.url));
const hasUi = existsSync(uiDir);
if (hasUi) await app.register(fastifyStatic, { root: uiDir, prefix: '/ui/' });

app.get('/', async (_req, reply) => (hasUi ? reply.redirect('/ui/') : reply.redirect('/services')));

app.get('/services', async (_req, reply) => {
  reply.type('text/html');
  const rows = config.services.map((s) => `<h3>${s.name} <small>${s.basePath}</small></h3><ul>${s.endpoints.map((e) => `<li><code>${e.method} ${s.basePath}${e.path}</code></li>`).join('')}</ul>`).join('');
  return `<body style="font-family:sans-serif;background:#111;color:#ddd"><h1>SimuStack: ${config.name}</h1>${rows}</body>`;
});

app.get('/_simustack/config', async () => config);

app.all('/*', async (req, reply) => {
  const url = new URL(req.url, 'http://x');
  const svc: ServiceConfig | undefined = [...config.services]
    .sort((a, b) => b.basePath.length - a.basePath.length)
    .find((s) => url.pathname === s.basePath || url.pathname.startsWith(s.basePath.replace(/\/$/, '') + '/'));
  if (!svc) return reply.code(404).send({ error: 'no_service' });
  const rel = url.pathname.slice(svc.basePath.replace(/\/$/, '').length) || '/';

  const candidates = svc.endpoints
    .filter((e) => e.method === req.method)
    .map((e) => ({ e, params: matchPath(e.path, rel) }))
    .filter((c): c is { e: EndpointConfig; params: Params } => c.params !== null)
    .sort((x, y) => specificity(y.e) - specificity(x.e) || x.e.id.localeCompare(y.e.id));
  if (!candidates.length) return reply.code(404).send({ error: 'no_route', service: svc.id });
  const { e, params } = candidates[0];

  if (!stores.has(svc.id)) stores.set(svc.id, new Map());
  const store = stores.get(svc.id)!;
  const ctx: Ctx & Record<string, unknown> = {
    params, query: req.query as Record<string, unknown>, body: req.body, headers: req.headers,
    state: Object.fromEntries(store), env: Object.fromEntries(config.environments.flatMap((x) => Object.entries(x.variables))),
  };

  for (const step of e.flow) {
    if (step.type === 'effects') {
      for (const fx of step.effects) {
        if (fx.op === 'create') { const id = String(render(fx.id ?? `id_${nextId++}`, ctx)); store.set(id, { id, ...(render(fx.value, ctx) as object) }); ctx.result = store.get(id); }
        if (fx.op === 'update') { const id = String(render(fx.id, ctx)); const cur = store.get(id); if (cur) { store.set(id, { ...cur, ...(render(fx.merge, ctx) as object) }); ctx.result = store.get(id); } }
        if (fx.op === 'delete') store.delete(String(render(fx.id, ctx)));
      }
    } else if (step.type === 'respond') {
      const r: ResponseDef = (step as RespondStep).response ?? { status: 200 };
      const status = Number(render(r.status, ctx));
      for (const [k, v] of Object.entries(r.headers ?? {})) reply.header(k, String(render(v, ctx)));
      const latency = e.latency?.kind === 'fixed' ? e.latency.ms : svc.latency?.kind === 'fixed' ? svc.latency.ms : 0;
      if (latency) await new Promise((res) => setTimeout(res, latency));
      return reply.code(status).send(render(r.body, ctx));
    }
  }
  return reply.code(204).send();
});

const port = Number(process.env.PORT ?? 4000);
const host = process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1';
await app.listen({ port, host });
console.log(`SimuStack running at http://127.0.0.1:${port}`);
