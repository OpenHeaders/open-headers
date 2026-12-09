/**
 * Create flow for `VariableHoverPopover` — which "Add to" control to
 * show for an unresolved reference, the scope Save commits to, and any
 * unavailability hint, all derived together so they can't drift.
 *
 * A place the person may not write to is not offered: it is absent from
 * "Add to", and a reference locked to it has nothing to add.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { VariableLookupResult } from '@openheaders/ui/shared/hooks/variables/useVariableLookup';
import type { CollectionFamily } from '@openheaders/ui/shared/variables';
import type { VariableOffers } from '../../offers/variable-offers';
import type { ScopeKey } from '../shared/scope-colors';

export type CreateScope = 'environment' | 'collection' | 'workspace' | 'vault';

/**
 * Whether a new variable may be written to each place that asks an act.
 * The Vault is not among them: a secret asks nothing.
 */
export type CreatePlacesHeld = Readonly<Record<Exclude<CreateScope, 'vault'>, boolean>>;

/**
 * The places held, from the shell's answers and the tree the card's
 * collection is in — `null` where the card stands in no collection, or
 * in one no list holds.
 */
export function createPlacesHeldOf(
  offers: VariableOffers,
  collectionFamily: CollectionFamily | null,
): CreatePlacesHeld {
  return {
    environment: offers.save.environment,
    workspace: offers.save.workspace,
    collection: collectionFamily !== null && offers.save.collection[collectionFamily],
  };
}

function placeHeld(scope: CreateScope, held: CreatePlacesHeld): boolean {
  return scope === 'vault' || held[scope];
}

/** Reference namespace → its create scope. Only the user-creatable
 *  namespaces map; reserved/runtime ones (live, step, file, dynamic)
 *  are absent, so a default falls through to Workspace. */
export const NAMESPACE_CREATE_SCOPE = {
  env: 'environment',
  vault: 'vault',
  collection: 'collection',
  workspace: 'workspace',
} as const;

export interface CreateOption {
  key: CreateScope;
  label: string;
  colorKey: ScopeKey;
  disabled?: boolean;
  hint?: string;
}

export function labelForCreateScope(s: CreateScope, t: Translate): string {
  switch (s) {
    case 'environment':
      return t('shared.templateInput.createScope.environment');
    case 'collection':
      return t('shared.templateInput.createScope.collection');
    case 'workspace':
      return t('shared.templateInput.createScope.workspace');
    case 'vault':
      return t('shared.templateInput.createScope.vault');
  }
}

export function createScopeToColorKey(s: CreateScope): ScopeKey {
  return s;
}

export function buildCreateOptions(
  namespace: VariableLookupResult['namespace'],
  hasActiveEnv: boolean,
  hasCollection: boolean,
  held: CreatePlacesHeld,
  t: Translate,
): CreateOption[] {
  // Reserved / runtime-only namespaces aren't creatable from the
  // popover — they need their dedicated editors (Live Variables, file
  // upload, workflow steps).
  if (namespace === 'live' || namespace === 'step' || namespace === 'file' || namespace === 'dynamic') {
    return [];
  }
  // Show every creatable destination the person may write to,
  // regardless of the reference's explicit namespace. The user picks
  // where the variable should live; the namespace dictates where the
  // resolver looks but doesn't constrain where storage happens.
  const all: CreateScope[] = ['environment', 'collection', 'workspace', 'vault'];
  return all
    .filter((k) => placeHeld(k, held))
    .map<CreateOption | null>((k) => {
      switch (k) {
        case 'environment':
          return {
            key: 'environment',
            label: t('shared.templateInput.createScope.environment'),
            colorKey: 'environment',
            disabled: !hasActiveEnv,
            hint: hasActiveEnv ? undefined : t('shared.templateInput.createScope.noActiveEnvHint'),
          };
        case 'collection':
          return hasCollection
            ? { key: 'collection', label: t('shared.templateInput.createScope.collection'), colorKey: 'collection' }
            : null;
        case 'workspace':
          return { key: 'workspace', label: t('shared.templateInput.createScope.workspace'), colorKey: 'workspace' };
        case 'vault':
          return { key: 'vault', label: t('shared.templateInput.createScope.vault'), colorKey: 'vault' };
        default:
          return null;
      }
    })
    .filter((o): o is CreateOption => o !== null);
}

/** How "Add to" is presented: a fixed label (a namespaced ref locks the
 *  scope), a switchable dropdown (a bare ref), or none (a reserved
 *  namespace, or a scope the person may not write to — nothing
 *  creatable). */
export type CreatePicker = 'fixed' | 'dropdown' | 'none';

export interface CreateFlow {
  picker: CreatePicker;
  /** Scope the Save commits to, or null when nothing is creatable here
   *  (Save stays disabled). */
  scope: CreateScope | null;
  /** Scope to label when `picker === 'fixed'`, even if it isn't creatable
   *  in this context. */
  fixedScope: CreateScope | null;
  /** Why a locked / offered scope isn't creatable here, for the hint.
   *  `not-held` has no hint: the reference reads as not defined and its
   *  value is not typed. */
  unavailable: 'no-active-env' | 'no-collection' | 'not-held' | null;
}

/** Single source of truth for the create flow — which "Add to" control to
 *  show, the scope it commits to, and any unavailability hint, all derived
 *  together so they can't drift. A namespaced reference (`{{vault.x}}`)
 *  LOCKS the scope to its prefix so the user can't create a variable the
 *  reference will never resolve; a bare reference is a free choice. */
export function resolveCreateFlow(
  namespaceScope: CreateScope | null,
  addTo: CreateScope | null,
  createOptions: CreateOption[],
  held: CreatePlacesHeld,
): CreateFlow {
  const enabled = (key: CreateScope) => createOptions.some((o) => o.key === key && !o.disabled);

  if (namespaceScope && !placeHeld(namespaceScope, held)) {
    return { picker: 'none', scope: null, fixedScope: null, unavailable: 'not-held' };
  }

  if (namespaceScope) {
    const available = enabled(namespaceScope);
    const unavailable = available
      ? null
      : namespaceScope === 'environment'
        ? 'no-active-env'
        : namespaceScope === 'collection'
          ? 'no-collection'
          : null;
    return { picker: 'fixed', scope: available ? namespaceScope : null, fixedScope: namespaceScope, unavailable };
  }

  if (createOptions.length === 0) {
    return { picker: 'none', scope: null, fixedScope: null, unavailable: null };
  }

  // Bare ref → free choice. Default to Workspace (the broadest), else the
  // first enabled option. Surface the env hint when Environment is offered
  // but disabled (no active env).
  const scope =
    addTo && enabled(addTo)
      ? addTo
      : (createOptions.find((o) => o.key === 'workspace' && !o.disabled)?.key ??
        createOptions.find((o) => !o.disabled)?.key ??
        null);
  const unavailable = createOptions.some((o) => o.key === 'environment' && o.disabled) ? 'no-active-env' : null;
  return { picker: 'dropdown', scope, fixedScope: null, unavailable };
}
