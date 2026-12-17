# SimuStack (minimal runnable core)

A local API simulation server. This is the bare minimum that runs; most of the platform described in the original brief is **not built yet** (see "Missing").

## Run

```bash
npm install
npm start                      # serves packages/server/src/sample-project.json on :4000
npm start -- path/to/project.json   # or your own project file
PORT=5000 npm start
```

Try it:

```bash
curl -XPOST localhost:4000/accounts -H 'content-type: application/json' -d '{"owner":"ann"}'
curl localhost:4000/accounts/me     # literal route wins over /:id
curl localhost:4000/accounts/42
```

Open http://127.0.0.1:4000/ for the UI (built from `packages/web`; run `npm run build` first). `/services` lists services and endpoints and `/_simustack/config` returns the loaded config.

For UI development run `npm run dev:web` (Vite on :5173).

## What works

- Project file (JSON) following the types in `packages/engine/src/types.ts`.
- Multiple services, each mounted at its `basePath` (longest prefix wins).
- Endpoints with GET/POST/PUT/PATCH/DELETE and `:param` path matching.
  Precedence: more literal segments win, ties broken by endpoint id (deterministic).
- Flow steps `effects` (create / update / delete) and `respond`.
- Safe templates: `{{ params.id }}`, `{{ body.x }}`, `{{ query.x }}`, `{{ env.X }}`, `{{ result }}`. Dotted lookups only; no code is evaluated.
- Per-service in-memory state, fixed latency (endpoint or service level).

Not yet tested beyond the manual curl checks above; there is no automated test suite.

## Missing

Everything below is unimplemented. The types for most of it exist in `packages/engine/src/types.ts` but nothing consumes them yet.

**Engine**
- Real expression language (conditions, functions, generated ids); only dotted lookups exist.
- Query/header/body matchers, request/response JSON Schema validation (AJV is installed but unused).
- State schemas, state machines/transitions, sequence-based responses, counters, previous-response references, reset/snapshots.
- Service-to-service calls, timeouts, retries with backoff, circuit breaker, correlation/trace propagation.
- Fault injection (latency distributions, jitter, 429/5xx, timeouts, connection failures, packet loss) at endpoint/service/dependency/environment level; seeded RNG.
- Lifecycle states (CREATED ... FAILED), graceful shutdown, concurrency limits.
- Load generator, metrics, traces, structured logs.
- Scenarios, assertions, recording, virtual clock, deterministic replay, run comparison.
- OpenAPI 3.1 import/export and contract testing.

**Server / persistence**
- SQLite persistence and migrations (`node:sqlite` is available), config versioning, project CRUD/duplicate/import/export, control-plane API, WebSocket realtime.

**UI**
- `packages/web` currently contains a **static visual shell only** (toolbar, component palette, React Flow canvas with demo nodes/edges, properties panel). Nodes can be dragged, connected, selected and added from the palette, but all data is hardcoded and none of it is connected to the server or the simulation. Toolbar buttons (Import, Save JSON, Play, Analyze, ...) do nothing; properties are read-only.
- Still missing: dashboard navigation/pages (Overview, Traces, Logs, Metrics, ...), charts, real architecture editing/validation, live status.

**Example & quality**
- The Fintech Checkout Simulation (6 services, scenarios, ledger invariants).
- Unit, integration, property-based, contract and Playwright tests; benchmarks and measured performance numbers. No acceptance target in the brief has been verified.

**Housekeeping**
- A hosted repo could not be created for this account, so the project exists only locally as a git repo.

## License

[Elastic License 2.0](LICENSE)
