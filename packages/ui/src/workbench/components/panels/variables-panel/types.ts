/**
 * Shared types + scope config for the Scope panel. The display model
 * (`DisplayVariable`) is what every view renders; the model builders
 * (`scope-variables`) produce it and the views never touch raw domain
 * shapes.
 */

import type {
  GraphqlRequest,
  GrpcRequest,
  MqttRequest,
  Request,
  Rule,
  Template,
  TotpAlgorithm,
  WebSocketRequest,
} from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';

// Per-scope metadata for the "All scopes" view. `labelKey` resolves to
// the section title; `namespace` is the reference prefix
// ({{namespace.name}}). The four real scopes form a fallback ladder for
// a bare {{name}} (highest → lowest precedence in the resolver):
// whichever ranks higher wins when the same name is defined in more than
// one. Live is namespace-only — reached solely via {{live.*}}, never
// part of bare-name fallback. Both facts surface in each scope's (i)
// popover (`buildScopeInfo`).
export const SCOPE_CONFIG = {
  vault: { labelKey: 'workbench.variables.panel.scope.vault', namespace: 'vault' },
  environment: { labelKey: 'workbench.variables.panel.scope.environment', namespace: 'env' },
  collection: { labelKey: 'workbench.variables.panel.scope.collection', namespace: 'collection' },
  workspace: { labelKey: 'workbench.variables.panel.scope.workspace', namespace: 'workspace' },
  live: { labelKey: 'workbench.variables.panel.scope.live', namespace: 'live' },
} as const satisfies Record<string, { labelKey: MessageKey; namespace: string }>;

export type DisplayScope = keyof typeof SCOPE_CONFIG;

/** What the focused tab references, if anything the Scope panel can
 *  filter to. Every request kind reads as `request` — the noun the
 *  section title and the empty line wear. */
export type ScopeKind = 'rule' | 'request' | 'template' | 'none';

/** The focused entity the "In scope" section walks, tagged by kind so
 *  the template walk can pick the kind's own collector. */
export type ScopeEntity =
  | { kind: 'rule'; entity: Rule }
  | { kind: 'template'; entity: Template }
  | { kind: 'request'; entity: Request }
  | { kind: 'grpc-request'; entity: GrpcRequest }
  | { kind: 'websocket-request'; entity: WebSocketRequest }
  | { kind: 'mqtt-request'; entity: MqttRequest }
  | { kind: 'graphql-request'; entity: GraphqlRequest };

/** What a value cell says in place of a value. */
export interface DisplayNote {
  text: string;
  tone: 'secondary' | 'warning' | 'error';
}

export interface DisplayVariable {
  name: string;
  value: string;
  scope: DisplayScope;
  isSensitive: boolean;
  resolved: boolean;
  /** Present only on TOTP-kind vault rows — the renderer uses these
   *  to mount a live `TotpPreview` instead of the masked-string cell.
   *  Codes refresh on a 1Hz tick from the seed; never persisted. */
  totp?: {
    seed: string;
    algorithm: TotpAlgorithm;
    digits: number;
    period: number;
  };
  /** Present only on `live` rows — the LV uid the value came from. The
   *  per-row dispatcher uses it to open the LV's edit tab directly
   *  instead of falling back to the LiveVariables list page. */
  liveVariableUid?: string;
  /** Present only on `live` rows — true when the backing workflow's
   *  recipe changed since the cached value was extracted. The row
   *  badges "needs re-run". */
  definitionallyStale?: boolean;
  /** Present only on a `live` row that holds no value — where the
   *  variable stands, in the words of the reference's own popover. */
  note?: DisplayNote;
}

/** The five scope buckets the "All" view renders, in priority order. */
export interface AllScopeVariables {
  vault: DisplayVariable[];
  environment: DisplayVariable[];
  collection: DisplayVariable[];
  workspace: DisplayVariable[];
  live: DisplayVariable[];
}
