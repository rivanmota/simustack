/**
 * SimuStack domain model. Pure data types: no runtime dependencies, safe to import
 * from the browser (`import type`) and from the server.
 */

export type JsonValue = null | boolean | number | string | JsonValue[] | { [k: string]: JsonValue };
export type JsonSchema = Record<string, unknown> | boolean;

export const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
export type HttpMethod = (typeof HTTP_METHODS)[number];

export const NODE_KINDS = ['service', 'gateway', 'loadBalancer', 'database', 'queue', 'external'] as const;
export type NodeKind = (typeof NODE_KINDS)[number];

export const LIFECYCLE_STATES = ['CREATED', 'VALIDATING', 'STARTING', 'RUNNING', 'STOPPING', 'STOPPED', 'FAILED'] as const;
export type LifecycleState = (typeof LIFECYCLE_STATES)[number];

/* ------------------------------------------------------------------ matching */

export interface MatchSpec {
  equals?: string | number | boolean;
  regex?: string;
  exists?: boolean;
  oneOf?: Array<string | number | boolean>;
}
export type MatchValue = string | number | boolean | MatchSpec;

export interface BodyMatcher {
  /** Dotted path into the JSON body, e.g. `customer.tier` or `items[0].sku`. */
  path: string;
  equals?: JsonValue;
  regex?: string;
  exists?: boolean;
  oneOf?: JsonValue[];
}

export interface RequestMatchers {
  query?: Record<string, MatchValue>;
  headers?: Record<string, MatchValue>;
  body?: BodyMatcher[];
}

/* ------------------------------------------------------------------- latency */

export type LatencySpec = (
  | { kind: 'fixed'; ms: number }
  | { kind: 'uniform'; minMs: number; maxMs: number }
  | { kind: 'normal'; meanMs: number; stdDevMs: number }
  | { kind: 'exponential'; meanMs: number }
  | { kind: 'lognormal'; medianMs: number; sigma: number }
) & { jitterMs?: number; capMs?: number };

/* --------------------------------------------------------------------- faults */

export type FailureSpec =
  | { kind: 'http'; status: number; body?: JsonValue; headers?: Record<string, string>; retryAfterMs?: number }
  | { kind: 'timeout'; hangMs?: number }
  | { kind: 'connection' }
  | { kind: 'packetLoss'; lossRate: number; packetBytes?: number; retransmitMs?: number; maxRetransmits?: number };

export type FaultScope =
  | { level: 'environment' }
  | { level: 'service'; serviceId: string }
  | { level: 'endpoint'; serviceId: string; endpointId: string }
  | { level: 'dependency'; dependencyId: string };

export interface FaultPolicy {
  id: string;
  name: string;
  enabled: boolean;
  scope: FaultScope;
  latency?: LatencySpec;
  failure?: FailureSpec;
  /** Probability (0..1) that the policy triggers for a given request. Default 1. */
  probability?: number;
  /** If true the failure is applied after the target processed the request (side effects happen, response is lost). */
  afterProcessing?: boolean;
  description?: string;
}

/* --------------------------------------------------------------- state model */

export interface StateTransition {
  name?: string;
  from: string | string[];
  to: string;
  /** Optional guard expression; has access to `self` (current record) and `next` (proposed record). */
  guard?: string;
}

export interface CollectionSchema {
  /** JSON schema every record must satisfy. */
  schema?: JsonSchema;
  /** Field that holds the lifecycle state (enables state-machine enforcement). */
  stateField?: string;
  initial?: string;
  states?: string[];
  transitions?: StateTransition[];
  /** Initial records keyed by id. */
  seed?: Record<string, JsonValue>;
}

export interface StateConfig {
  collections: Record<string, CollectionSchema>;
  counters?: Record<string, number>;
  kv?: Record<string, JsonValue>;
}

export type Effect =
  | { op: 'create'; collection: string; id?: string; value: JsonValue }
  | { op: 'upsert'; collection: string; id?: string; value: JsonValue }
  | { op: 'update'; collection: string; id: string; set?: Record<string, JsonValue>; merge?: JsonValue }
  | { op: 'transition'; collection: string; id: string; to: string; via?: string }
  | { op: 'delete'; collection: string; id: string }
  | { op: 'counter'; name: string; by?: number | string }
  | { op: 'kv'; key: string; value: JsonValue };

/* ---------------------------------------------------------------- behaviour */

export interface ResponseDef {
  /** Number or template evaluating to a number. */
  status: number | string;
  headers?: Record<string, string>;
  body?: JsonValue;
  contentType?: string;
}

export interface EffectsStep {
  type: 'effects';
  id?: string;
  when?: string;
  effects: Effect[];
  /** Response used when the effects fail (not found / conflict / invalid transition / schema). */
  onError?: ResponseDef;
}

export interface CallStep {
  type: 'call';
  /** Name under which the result is exposed to later steps as `calls.<name>`. */
  name: string;
  /** Id of a DependencyConfig whose `fromServiceId` is the owning service. */
  dependency: string;
  method: HttpMethod;
  path: string;
  query?: Record<string, string>;
  headers?: Record<string, string>;
  body?: JsonValue;
  when?: string;
  /** `fail` (default) terminates the flow with a propagated error; `continue` lets later steps inspect `calls.<name>`. */
  onFailure?: 'fail' | 'continue';
}

export interface RespondStep {
  type: 'respond';
  id?: string;
  when?: string;
  response?: ResponseDef;
  /** Sequence-based behaviour: the n-th time this step is selected it uses sequence[n]. */
  sequence?: ResponseDef[];
  sequenceMode?: 'cycle' | 'stick';
  effects?: Effect[];
  onError?: ResponseDef;
}

export type FlowStep = EffectsStep | CallStep | RespondStep;

export interface EndpointDoc {
  summary?: string;
  description?: string;
  tags?: string[];
  operationId?: string;
  deprecated?: boolean;
  parameters?: Array<{ name: string; in: 'path' | 'query' | 'header'; required?: boolean; description?: string; schema?: JsonSchema; example?: JsonValue }>;
  requestExample?: JsonValue;
  responseExamples?: Record<string, JsonValue>;
}

export type ValidationMode = 'off' | 'warn' | 'enforce';

export interface EndpointConfig {
  id: string;
  name?: string;
  method: HttpMethod;
  /** Path relative to the service base path, e.g. `/accounts/:id`. */
  path: string;
  priority?: number;
  matchers?: RequestMatchers;
  requestSchema?: JsonSchema;
  querySchema?: JsonSchema;
  /** Response schemas keyed by status code or `default`. */
  responseSchemas?: Record<string, JsonSchema>;
  requestValidation?: ValidationMode;
  responseValidation?: ValidationMode;
  latency?: LatencySpec;
  flow: FlowStep[];
  doc?: EndpointDoc;
}

/* ----------------------------------------------------------------- topology */

export interface LoadBalancerConfig {
  strategy: 'roundRobin' | 'random' | 'leastFailures';
}

export interface ServiceConfig {
  id: string;
  name: string;
  kind: NodeKind;
  basePath: string;
  description?: string;
  endpoints: EndpointConfig[];
  state?: StateConfig;
  latency?: LatencySpec;
  variables?: Record<string, string>;
  /** Maximum in-flight requests before the service sheds load with 503. */
  maxConcurrency?: number;
  loadBalancer?: LoadBalancerConfig;
}

export interface BackoffSpec {
  kind: 'fixed' | 'exponential';
  baseMs: number;
  factor?: number;
  maxMs?: number;
  /** 0..1 fraction of the delay randomised (seeded). */
  jitter?: number;
}

export interface RetryPolicy {
  maxAttempts: number;
  backoff?: BackoffSpec;
  retryOn?: number[];
  retryOnTimeout?: boolean;
  retryOnConnection?: boolean;
  /** Retry POST/PATCH without an Idempotency-Key header. Default false. */
  retryUnsafe?: boolean;
}

export interface CircuitBreakerConfig {
  enabled: boolean;
  /** Number of failures inside the sliding window that opens the circuit. */
  failureThreshold: number;
  windowSize: number;
  recoveryMs: number;
  halfOpenMaxCalls: number;
  successThreshold: number;
  failureStatuses?: number[];
}

export interface DependencyConfig {
  id: string;
  fromServiceId: string;
  toServiceId: string;
  label?: string;
  timeoutMs: number;
  retry?: RetryPolicy;
  circuitBreaker?: CircuitBreakerConfig;
}

/* ------------------------------------------------------------------ traffic */

export interface TrafficRequestTemplate {
  label: string;
  weight?: number;
  /** Target service id (external ingress). */
  serviceId: string;
  method: HttpMethod;
  path: string;
  query?: Record<string, string>;
  headers?: Record<string, string>;
  body?: JsonValue;
  /** Statuses considered successful (default: any status < 400). */
  expectStatus?: number[];
  /** Values captured from the response for later journey steps: name -> expression over `response`. */
  capture?: Record<string, string>;
}

export type TrafficPattern =
  | { kind: 'constant'; rps: number }
  | { kind: 'ramp'; fromRps: number; toRps: number }
  | { kind: 'burst'; baseRps: number; burstRps: number; burstEveryMs: number; burstDurationMs: number }
  | { kind: 'closedLoop' };

export interface TrafficProfile {
  id: string;
  name: string;
  pattern: TrafficPattern;
  durationMs: number;
  /** Concurrent virtual clients (closed loop) or in-flight cap (open loop). */
  virtualClients: number;
  thinkTimeMs?: number;
  arrival?: 'fixed' | 'poisson';
  selection?: 'weighted' | 'roundRobin';
  requests: TrafficRequestTemplate[];
  /** If true, each virtual client executes `requests` as an ordered journey. */
  journey?: boolean;
  requestTimeoutMs?: number;
}

export interface TrafficLimits {
  maxVirtualClients: number;
  maxRps: number;
  maxDurationMs: number;
  maxTotalRequests: number;
}

export const DEFAULT_TRAFFIC_LIMITS: TrafficLimits = {
  maxVirtualClients: 500,
  maxRps: 5000,
  maxDurationMs: 10 * 60_000,
  maxTotalRequests: 1_000_000,
};

/* ---------------------------------------------------------------- scenarios */

export type ScenarioAction =
  | { type: 'setFault'; fault: FaultPolicy }
  | { type: 'enableFault'; faultId: string }
  | { type: 'disableFault'; faultId: string }
  | { type: 'removeFault'; faultId: string }
  | { type: 'clearFaults' }
  | { type: 'request'; label: string; serviceId: string; method: HttpMethod; path: string; headers?: Record<string, string>; body?: JsonValue; query?: Record<string, string> }
  | { type: 'resetState' }
  | { type: 'startTraffic'; profileId: string }
  | { type: 'mark'; label: string };

export interface ScenarioStep {
  id?: string;
  atMs: number;
  description?: string;
  action: ScenarioAction;
}

export interface TimeWindow {
  fromMs?: number;
  toMs?: number;
}

export type ScenarioAssertion = { id: string; description?: string } & (
  | { type: 'expectedStatus'; source?: string; status: number | number[]; minRatio?: number; window?: TimeWindow }
  | { type: 'maxResponseTime'; source?: string; percentile?: 'p50' | 'p90' | 'p95' | 'p99' | 'max'; ms: number; window?: TimeWindow }
  | { type: 'maxErrorRate'; source?: string; rate: number; window?: TimeWindow }
  | { type: 'stateTransition'; serviceId: string; collection: string; from?: string; to: string; minCount?: number; maxCount?: number }
  | { type: 'serviceAvailability'; serviceId: string; minAvailability: number; window?: TimeWindow }
  | { type: 'circuitBreaker'; dependencyId: string; state: 'CLOSED' | 'OPEN' | 'HALF_OPEN'; when: 'ever' | 'atEnd' | 'never' }
  | { type: 'expression'; expr: string }
);

export interface ScenarioInitialState {
  services?: Record<string, { collections?: Record<string, Record<string, JsonValue>>; counters?: Record<string, number>; kv?: Record<string, JsonValue> }>;
}

export interface Scenario {
  id: string;
  name: string;
  description?: string;
  seed?: number;
  durationMs: number;
  drainMs?: number;
  initialState?: ScenarioInitialState;
  faults?: FaultPolicy[];
  traffic: Array<{ profileId: string; startAtMs?: number }>;
  steps: ScenarioStep[];
  assertions: ScenarioAssertion[];
}

/* ---------------------------------------------------------------- contracts */

export interface ApiTestCase {
  id: string;
  name: string;
  serviceId: string;
  method: HttpMethod;
  path: string;
  query?: Record<string, string>;
  headers?: Record<string, string>;
  body?: JsonValue;
  expect: {
    status?: number | number[];
    bodySchema?: JsonSchema;
    /** Dotted path -> expected value. */
    bodyEquals?: Record<string, JsonValue>;
    headers?: Record<string, string>;
    maxLatencyMs?: number;
  };
}

export interface ApiTestCollection {
  id: string;
  name: string;
  tests: ApiTestCase[];
}

/* ------------------------------------------------------------------ project */

export interface EnvironmentConfig {
  id: string;
  name: string;
  variables: Record<string, string>;
}

export interface ObservabilityConfig {
  maxSpans: number;
  maxLogs: number;
  maxEvents: number;
  metricsWindowMs: number;
  metricsRetentionWindows: number;
}

export const DEFAULT_OBSERVABILITY: ObservabilityConfig = {
  maxSpans: 50_000,
  maxLogs: 20_000,
  maxEvents: 100_000,
  metricsWindowMs: 1000,
  metricsRetentionWindows: 900,
};

export interface LayoutPosition {
  x: number;
  y: number;
}

export interface ProjectConfig {
  schemaVersion: 1;
  name: string;
  description?: string;
  seed: number;
  environments: EnvironmentConfig[];
  activeEnvironmentId: string;
  services: ServiceConfig[];
  dependencies: DependencyConfig[];
  faults: FaultPolicy[];
  trafficProfiles: TrafficProfile[];
  scenarios: Scenario[];
  testCollections: ApiTestCollection[];
  layout: Record<string, LayoutPosition>;
  observability?: Partial<ObservabilityConfig>;
  trafficLimits?: Partial<TrafficLimits>;
}

/* -------------------------------------------------------------- validation */

export type IssueSeverity = 'error' | 'warning';
export interface ValidationIssue {
  severity: IssueSeverity;
  code: string;
  path: string;
  message: string;
}

/* ----------------------------------------------------------- runtime shapes */

export interface SimRequest {
  method: HttpMethod | string;
  /** Path including query string, relative to the target (external: full path including base path). */
  url: string;
  headers: Record<string, string>;
  body?: unknown;
  /** Raw body text if the body failed to parse as JSON. */
  rawBody?: string;
}

export interface SimResponse {
  status: number;
  headers: Record<string, string>;
  body?: unknown;
  /** Simulated transport-level failure (no HTTP response). */
  connectionError?: 'reset' | 'refused';
}

export type SpanKind = 'server' | 'client';

export interface SpanRecord {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  requestId: string;
  correlationId: string;
  kind: SpanKind;
  service: string;
  endpoint: string;
  method: string;
  path: string;
  startTime: number;
  duration: number;
  status: number;
  error?: { kind: string; message: string };
  attributes: Record<string, JsonValue>;
}

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
export interface LogRecord {
  seq: number;
  t: number;
  level: LogLevel;
  service: string;
  message: string;
  requestId?: string;
  correlationId?: string;
  traceId?: string;
  spanId?: string;
  fields?: Record<string, JsonValue>;
}

export type BreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';
