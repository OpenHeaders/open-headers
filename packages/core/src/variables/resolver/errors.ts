import type { ResolvedVariable } from '../../types';
import type { DomainIssueKind } from '../../utils/condition-validation';
import { parseReference, type VariableNamespace } from '../namespaces';

/**
 * Environment identity snapshot attached to resolution errors.
 *
 * When the resolver reports that `{{env.API_URL}}` is unset, the UI needs to
 * know *which* active env was checked and whether a default was available.
 * The caller passes this snapshot in so error objects carry it through.
 */
export interface ResolutionEnvSnapshot {
  activeEnvironmentId: string | null;
  defaultEnvironmentId: string | null;
}

// ── Resolution errors ──────────────────────────────────────────────

/**
 * Why a specific `{{...}}` reference didn't resolve. Passed to the UI so it
 * can show an actionable message next to the field — not a generic
 * "undefined variable" dead-end. See ARCHITECTURE.md §5 — "errors-as-spec".
 */
export type ResolutionErrorReason =
  | 'empty' // `{{}}` or `{{ns.}}`
  | 'unknown-namespace' // `{{foo.X}}` — foo is not a registered namespace
  | 'unset-in-scope' // `{{env.X}}` but X not in active env (and no default fallback)
  | 'step-out-of-context' // `{{step.X.Y}}` outside an active Live Workflow step
  | 'call-out-of-context' // `{{call.X}}` anywhere but a mock's answer
  | 'mock-out-of-context' // `{{mock.X}}` anywhere but where a request is written
  // `{{mock.X}}` names a mock the workspace holds, and no address
  // answers for it on this send (see MockStanding). Four distinct
  // reasons because the fixes differ: start the mock, connect the place
  // that runs mocks, ask again, or run the request where the mock runs.
  | 'mock-not-running'
  | 'mock-no-place'
  | 'mock-unasked'
  | 'mock-unreachable'
  | 'unresolved' // `{{X}}` — nowhere in the 4-scope chain
  // `{{vault.X}}` names a secret-manager entry whose provider resolution
  // failed with a typed reason (see SecretManagerFailures). Four
  // distinct reasons because the fixes differ: authorize/unlock the
  // manager, fix the reference, make the provider available here, or
  // connect the desktop app this surface resolves through.
  | 'secret-authorization-required'
  | 'secret-not-found'
  | 'secret-unavailable'
  | 'secret-broker-unreachable'
  // The reference resolved cleanly, but the resolved value isn't a legal
  // hostname for `requestDomains` (scheme, path, wildcard, whitespace,
  // non-ASCII, …). We sanitize at compile time so the rule still ships,
  // but surface the diagnosis so the user knows their variable is shaped
  // wrong.
  | 'invalid-resolved-value';

/**
 * Return shape of the diagnostic scoped-resolver. `failureReason` is
 * set when resolution failed for a reason richer than "not in scope" —
 * `step-out-of-context`, `call-out-of-context`, the `mock-*` standings
 * of a mock that gives no address, and the typed `secret-*` failures from the
 * secret-manager registry. `resolveTemplate` passes any failureReason
 * straight through to the emitted {@link ResolutionError}.
 */
export interface ScopedResolution {
  resolved: ResolvedVariable | null;
  failureReason?: ResolutionErrorReason;
}

/**
 * Structured facts behind a hint, for reasons whose message carries
 * site-specific data. UI-side keyed hint rendering consumes these
 * instead of parsing the English `hint` string.
 */
export interface ResolutionErrorParams {
  /** Dominant domain-issue kind for `invalid-resolved-value` errors
   *  raised by post-resolve domain sanitization. */
  domainIssueKind?: DomainIssueKind;
}

export interface ResolutionError {
  /** The raw text between the braces, trimmed. E.g. "env.API_URL" or "foo.X". */
  reference: string;
  /** Specific failure category. */
  reason: ResolutionErrorReason;
  /**
   * Parsed namespace, or `null` if the reference is flat. `'unknown'` if the
   * segment before the dot is not a registered namespace.
   */
  namespace: VariableNamespace | 'unknown' | null;
  /** The variable name portion (without the namespace prefix). Empty for `empty` reason. */
  variableName: string;
  /** Active env uid at resolution time, or null if "no environment". */
  activeEnvironmentId: string | null;
  /** Default env uid at resolution time, or null if none is configured. */
  defaultEnvironmentId: string | null;
  /** Short human-readable fix hint — the operational-plane English
   *  fallback. UI surfaces render a keyed hint from `reason` +
   *  `params` instead where possible. */
  hint: string;
  /** Structured facts behind the hint, when the reason carries them. */
  params?: ResolutionErrorParams;
}

/**
 * Construct a `ResolutionError` for a `{{ref}}` whose resolution
 * succeeded at the resolver layer but whose resolved value is rejected
 * downstream (post-resolve domain sanitization, type coercion failure,
 * …). Lives here so the namespace parsing + hint generation stays
 * colocated with the rest of the error-construction code.
 *
 * `reference` is the raw text between the braces, e.g. `'env.API_HOST'`
 * or `'API_HOST'`. The `customHint` overrides the default per-reason
 * hint when the caller has site-specific advice (e.g. "got
 * `https://...` — drop the scheme"); `params` carries the same facts
 * structurally so keyed UI hints don't have to parse the English.
 */
export function buildPostResolveError(
  reference: string,
  reason: ResolutionErrorReason,
  env: ResolutionEnvSnapshot | undefined,
  customHint?: string,
  params?: ResolutionErrorParams,
): ResolutionError {
  const trimmed = reference.trim();
  const parsed = parseReference(trimmed);
  const namespace: VariableNamespace | 'unknown' | null = parsed.ok
    ? parsed.ref.namespace
    : parsed.reason === 'unknown-namespace'
      ? 'unknown'
      : null;
  const variableName = parsed.ok ? parsed.ref.name : trimmed;
  const activeEnvironmentId = env?.activeEnvironmentId ?? null;
  const defaultEnvironmentId = env?.defaultEnvironmentId ?? null;
  return {
    reference: trimmed,
    reason,
    namespace,
    variableName,
    activeEnvironmentId,
    defaultEnvironmentId,
    hint: customHint ?? buildHint(reason, namespace, activeEnvironmentId),
    ...(params ? { params } : {}),
  };
}

export function buildHint(
  reason: ResolutionErrorReason,
  namespace: VariableNamespace | 'unknown' | null,
  activeEnvironmentId: string | null,
): string {
  switch (reason) {
    case 'empty':
      return 'Reference is empty. Use {{name}} or {{namespace.name}}.';
    case 'unknown-namespace':
      return 'Unknown namespace. Valid namespaces: env, vault, collection, workspace, file, live, step, dynamic, call, mock.';
    case 'unset-in-scope':
      if (namespace === 'env') {
        return activeEnvironmentId
          ? 'Set this variable in Environments → active environment (or in the default environment as a fallback).'
          : 'No active environment is selected. Select one in Environments, or set a default environment.';
      }
      if (namespace === 'vault') return 'Set this secret in the Vault.';
      if (namespace === 'collection') return 'Set this variable in the current collection.';
      if (namespace === 'workspace') return 'Set this variable in Workspace Variables.';
      if (namespace === 'file') return 'Reference this file by its sha256 hash.';
      if (namespace === 'live')
        return 'No Live Variable by that name. Create one in Live Variables, or wait for its first refresh to populate.';
      if (namespace === 'step')
        return 'Step id or capture name not found in this workflow run. Check the workflow step configuration.';
      if (namespace === 'dynamic')
        return 'No built-in generator by that name. Pick one from the suggestion list ({{dynamic.uuid}}, {{dynamic.timestamp}}, …).';
      if (namespace === 'mock') return "No mock has this key. A mock's key is on its Settings tab.";
      return 'Not set in this scope.';
    case 'step-out-of-context':
      return 'Step references ({{step.<stepId>.<captureName>}}) are only valid inside a Live Workflow step.';
    case 'call-out-of-context':
      return "Call references ({{call.<value>}}) are only valid inside a mock's answer.";
    case 'mock-out-of-context':
      return 'Mock references ({{mock.<key>}}) are only valid where a request is written.';
    case 'mock-not-running':
      return 'This mock is not running. Start it, then send again.';
    case 'mock-no-place':
      return 'Mocks cannot run here: a mock needs the desktop app.';
    case 'mock-unasked':
      return 'The desktop app did not answer, so it is not known whether this mock runs. Try again.';
    case 'mock-unreachable':
      return 'This mock runs on the desktop app, which a request run on a server cannot reach. Run the request on this computer.';
    case 'secret-authorization-required':
      return 'The secret manager holding this entry needs authorization. Unlock or approve access in the manager, then retry.';
    case 'secret-not-found':
      return 'The secret manager could not find a secret at this reference. Check the reference fields in the Vault entry.';
    case 'secret-unavailable':
      return 'The secret manager for this entry is not available on this device. Install or configure it, then retry.';
    case 'secret-broker-unreachable':
      return 'This entry resolves through the desktop app on this computer. Connect the desktop app, then retry.';
    case 'unresolved':
      return 'Not found in vault, environment, collection, or workspace. Define it in one of those scopes.';
    case 'invalid-resolved-value':
      return 'Variable resolved to a value Chrome rejects in this slot — check the variable definition and use bare hostnames (no scheme, no path, no wildcard).';
  }
}

/**
 * The unresolved references one resolution pass collected, keyed by
 * the raw reference text (`vault.X`, `X`) — the session executors'
 * collector: every Connect-time template and every rider adds its
 * misses here, each with its reason and hint, so the gate names the
 * fix beside the name (the HTTP gate's parity).
 */
export type UnresolvedReferences = Map<string, ResolutionError>;

/** Add one pass's errors to the collector — the first error per reference stands. */
export function collectUnresolvedReferences(errors: readonly ResolutionError[], into: UnresolvedReferences): void {
  for (const error of errors) {
    if (!into.has(error.reference)) into.set(error.reference, error);
  }
}

/**
 * Whether an unresolved reference REFUSES a send, or rides as written.
 * A plain miss (no scope answers, an unknown namespace, a step
 * reference outside a run) is an authoring state the editor already
 * shows — the send goes with the literal and the response says what
 * the server made of it. A secret manager's typed failure is a defined
 * credential that could not be fetched on this send (authorize, fix
 * the reference, make the manager available, connect the desktop app):
 * its slot is never meant to carry a placeholder, so the send waits
 * for the fix. A mock the workspace holds that gives no address on
 * this send is the same: the reference stands where an address goes,
 * and written out it dials nothing. A key no mock holds, and a mock
 * named where no request is written, are plain misses. One rule by
 * reason, on every host.
 */
export function refusesSend(error: ResolutionError): boolean {
  switch (error.reason) {
    case 'secret-authorization-required':
    case 'secret-not-found':
    case 'secret-unavailable':
    case 'secret-broker-unreachable':
    case 'mock-not-running':
    case 'mock-no-place':
    case 'mock-unasked':
    case 'mock-unreachable':
      return true;
    default:
      return false;
  }
}

/**
 * Whether an unresolved reference WAITS: it names a thing the workspace
 * holds, and what stands between it and a value is no part of the text
 * — a mock that is not running, a place that could not be asked. A
 * surface paints it apart from a miss, and a row that marks an entity
 * unresolved leaves it out: nothing is to be mended where the reference
 * is written.
 */
export function waitsForValue(error: ResolutionError): boolean {
  switch (error.reason) {
    case 'mock-not-running':
    case 'mock-no-place':
    case 'mock-unasked':
    case 'mock-unreachable':
      return true;
    default:
      return false;
  }
}
