/**
 * SpecTab — the HTTP request's spec binding surface, in the one column
 * every Spec tab has (`DefinitionColumn`): the spec box for the
 * request's own OpenAPI link (a request inside a spec-generated
 * collection inherits the collection's link until it picks one), an
 * OpenAPI file imported as a spec and, beside it, a spec made here
 * (`useSpecMadeHere`); then, from the linked spec, the collection it
 * reads through and its drift, the operation this request pairs with by
 * method + URL template, and the fields that differ from the spec with
 * a per-field Apply — the same comparison the collection's Update dialog
 * runs, one request at a time. A linked spec that is gone, or whose text
 * does not read, is the card on top.
 */

import type { Collection } from '@openheaders/core/types';
import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import { useSpecs } from '@openheaders/ui/shared/hooks/readers/useSpecs';
import { Button, Typography } from 'antd';
import type React from 'react';
import { useCallback, useMemo } from 'react';
import DefinitionColumn, { type DefinitionFault } from '../shared/DefinitionColumn';
import SpecBox from '../shared/SpecBox';
import { useSpecMadeHere } from '../shared/useSpecMadeHere';
import type { SpecChangedField } from '../specs/spec-update-plan';
import type { Draft } from './draft';
import { applySpecOperation, type RequestSpecOperation } from './request-spec-binding';
import { type RequestSpecBindingState, useRequestSpecBinding } from './useRequestSpecBinding';

const { Text } = Typography;

/** The spec fields the tab can converge — `name` is the tab's identity,
 *  not draft content, so a rename stays the user's. */
const APPLICABLE_FIELDS: readonly SpecChangedField[] = [
  'description',
  'url',
  'headers',
  'params',
  'pathParams',
  'auth',
  'body',
];

/** One sentence per field — the grammar lives in the catalog, never
 *  composed from a label. */
const FIELD_DIFFERS_KEYS = {
  name: 'workbench.editors.request.spec.fieldDiffers.name',
  description: 'workbench.editors.request.spec.fieldDiffers.description',
  url: 'workbench.editors.request.spec.fieldDiffers.url',
  headers: 'workbench.editors.request.spec.fieldDiffers.headers',
  params: 'workbench.editors.request.spec.fieldDiffers.params',
  pathParams: 'workbench.editors.request.spec.fieldDiffers.pathParams',
  auth: 'workbench.editors.request.spec.fieldDiffers.auth',
  body: 'workbench.editors.request.spec.fieldDiffers.body',
} as const satisfies Record<SpecChangedField, string>;

interface SpecTabProps {
  workspaceId: string | null;
  /** The request's containing collection, when saved into one. */
  collection: Collection | undefined;
  requestName: string;
  draft: Draft;
  setDraft: React.Dispatch<React.SetStateAction<Draft>>;
  /** Whether the person may make a spec — the import and the spec made here. */
  mayCreateSpec: boolean;
}

/** What stands in the way of the linked document; null for one that reads, and for no link. */
function specFault({ binding, refresh }: RequestSpecBindingState, t: Translate): DefinitionFault | null {
  if (binding.kind === 'missing') {
    return { sentence: t('workbench.editors.request.definition.specMissing'), details: [] };
  }
  if (binding.kind === 'parseError') {
    return {
      sentence: t('workbench.editors.request.definition.unreadable'),
      details: [binding.message],
      onRetry: refresh,
    };
  }
  return null;
}

const SpecTab: React.FC<SpecTabProps> = ({ workspaceId, collection, requestName, draft, setDraft, mayCreateSpec }) => {
  const t = useT();
  const state = useRequestSpecBinding(workspaceId, collection, draft, requestName);
  const { binding, refresh, readAt } = state;
  const specs = useSpecs(workspaceId);
  const openapiSpecs = useMemo(
    () => specs.filter((s) => s.format === 'openapi-3.0' || s.format === 'openapi-3.1'),
    [specs],
  );
  const inherited =
    binding.kind !== 'unlinked' && binding.source.kind === 'collection' ? binding.source.collection : null;
  const inheritedSpecName =
    inherited && (binding.kind === 'linked' || binding.kind === 'parseError') ? binding.spec.name : null;

  const linkSpec = useCallback((specUid: string) => setDraft((d) => ({ ...d, specLink: { specUid } })), [setDraft]);
  const made = useSpecMadeHere({
    workspaceId,
    mayCreateSpec,
    kind: 'http',
    onLinked: linkSpec,
    testid: 'request-spec-tab',
  });

  const apply = useCallback(
    (operation: RequestSpecOperation, fields: readonly SpecChangedField[]) => {
      setDraft((d) => applySpecOperation(d, operation, fields));
    },
    [setDraft],
  );

  const applicable =
    binding.kind === 'linked'
      ? binding.operation?.changedFields.filter((f) => APPLICABLE_FIELDS.includes(f))
      : undefined;

  return (
    <>
      {made.picker}
      <DefinitionColumn
        testid="request-spec-tab"
        fault={specFault(state, t)}
        {...made.rows}
        box={
          <SpecBox
            testid="request-spec-select"
            specs={openapiSpecs}
            value={draft.specLink?.specUid ?? null}
            placeholder={
              inheritedSpecName !== null
                ? t('workbench.editors.request.spec.inheritedPlaceholder', { name: inheritedSpecName })
                : t('workbench.editors.request.spec.selectPlaceholder')
            }
            format="OpenAPI"
            onChange={(specUid) =>
              setDraft((d) => ({ ...d, specLink: specUid === undefined ? undefined : { specUid } }))
            }
            onRefresh={refresh}
            readAt={readAt}
          />
        }
      >
        {inherited && (
          <Text type="secondary" style={{ fontSize: 11 }} data-testid="request-spec-from-collection">
            {t('workbench.editors.request.spec.fromCollection', { name: inherited.name })}
          </Text>
        )}
        {binding.kind === 'linked' && binding.drifted === true && (
          <Text type="warning" style={{ fontSize: 11 }} data-testid="request-spec-drifted">
            {t('workbench.editors.request.spec.drifted')}
          </Text>
        )}
        {binding.kind === 'linked' && binding.operation === null && (
          <Text type="secondary" style={{ fontSize: 12 }} data-testid="request-spec-no-operation">
            {t('workbench.editors.request.spec.noOperation', { method: draft.method, url: draft.url })}
          </Text>
        )}
        {binding.kind === 'linked' && binding.operation !== null && applicable !== undefined && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }} data-testid="request-spec-operation">
            <div>
              <Text type="secondary" style={{ display: 'block', fontSize: 11, marginBottom: 4 }}>
                {t('workbench.editors.request.spec.operation')}
              </Text>
              <Text style={{ fontSize: 12, fontWeight: 500 }}>{binding.operation.spec.name}</Text>
              {binding.operation.spec.description && (
                <Text type="secondary" style={{ display: 'block', fontSize: 12, whiteSpace: 'pre-wrap', marginTop: 4 }}>
                  {binding.operation.spec.description}
                </Text>
              )}
            </div>
            {applicable.length === 0 ? (
              <Text type="secondary" style={{ fontSize: 12 }} data-testid="request-spec-in-sync">
                {t('workbench.editors.request.spec.inSync')}
              </Text>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {applicable.map((field) => (
                  <div key={field} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Text style={{ fontSize: 12, flex: 1 }}>{t(FIELD_DIFFERS_KEYS[field])}</Text>
                    <Button
                      size="small"
                      onClick={() => binding.operation && apply(binding.operation, [field])}
                      data-testid={`request-spec-apply-${field}`}
                    >
                      {t('workbench.editors.request.spec.apply')}
                    </Button>
                  </div>
                ))}
                {applicable.length > 1 && (
                  <div>
                    <Button
                      size="small"
                      type="primary"
                      onClick={() => binding.operation && apply(binding.operation, applicable)}
                      data-testid="request-spec-apply-all"
                    >
                      {t('workbench.editors.request.spec.applyAll')}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </DefinitionColumn>
    </>
  );
};

export default SpecTab;
