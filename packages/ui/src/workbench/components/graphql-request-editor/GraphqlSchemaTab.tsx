/**
 * GraphqlSchemaTab — the Schema tab: where the request's schema comes
 * from, the gRPC Service definition tab's sibling in the arrangement
 * both share (`DefinitionSourceLayout`). The source select holds the
 * two resolvable sources — introspection through the compile (the
 * answer kept on this device) and a linked `graphql` Spec — plus the
 * import affordance that mints a Spec from an SDL / introspection file
 * and links it.
 *
 * Introspection shows when the endpoint answered (and which endpoint,
 * once the request writes another), the fetch that becomes Refresh, and
 * why the last fetch gave nothing, as the window says it
 * (`graphql-introspection-copy.ts`). The linked-spec source reads the
 * spec binding (the request's own ids-only `specLink`, else its
 * collection's) and names the spec — the LINK itself is the Spec tab's,
 * the family's binding surface, so this tab points there instead of
 * carrying a second picker; picking introspection while the request
 * links its own spec clears the link (a save-worthy change). The
 * standing schema reports its size and roots; its build problems list
 * beneath.
 */

import { isBuiltInScalar, isIntrospectionName } from '@openheaders/core/graphql';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Select, Tag, Typography } from 'antd';
import type React from 'react';
import { useMemo, useState } from 'react';
import DefinitionSourceLayout from '../shared/DefinitionSourceLayout';
import SpecEmptyCta from '../shared/SpecEmptyCta';
import { specFormatLabel } from '../specs/spec-format-labels';
import { specSavedLabel } from '../specs/spec-said-version';
import { introspectionFailureText } from './graphql-introspection-copy';
import type { GraphqlSchemaSourceChoice, GraphqlSchemaState } from './use-graphql-schema';
import type { GraphqlSpecBindingState } from './useGraphqlSpecBinding';

const { Text } = Typography;

interface GraphqlSchemaTabProps {
  state: GraphqlSchemaState;
  specs: GraphqlSpecBindingState;
  /** The endpoint as the request writes it now. */
  url: string;
  /** Fetches the schema. Handed in only where that send is offered: the
   *  tab has no Introspect or Refresh without it. */
  onIntrospect?: () => void;
  /** Why an offered fetch cannot go now — no place can send it; null = it can. */
  blockedReason: string | null;
  /** Clears the request's own link (the introspection pick). */
  onUnlinkSpec: () => void;
  /** Opens the editor's schema file picker. Handed in only where the
   *  person may make a spec: the tab has no import without it. */
  onImportSchema?: () => void;
  /** Switches the editor to the Spec tab — where the link is set. */
  onOpenSpecTab: () => void;
}

const linkStyle: React.CSSProperties = { padding: 0, fontSize: 12, height: 'auto' };
const rowStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' };
const tagStyle: React.CSSProperties = { margin: 0, fontSize: 11 };

const GraphqlSchemaTab: React.FC<GraphqlSchemaTabProps> = ({
  state,
  specs,
  url,
  onIntrospect,
  blockedReason,
  onUnlinkSpec,
  onImportSchema,
  onOpenSpecTab,
}) => {
  const t = useT();
  const { binding, graphqlSpecs } = specs;
  // The select's own pick while no spec is linked yet — a link makes
  // the choice the entity's.
  const [pending, setPending] = useState<GraphqlSchemaSourceChoice | null>(null);
  const choice: GraphqlSchemaSourceChoice = binding.kind !== 'unlinked' ? 'spec' : (pending ?? 'introspection');
  // A link inherited from the collection is not the request's to
  // clear — introspection needs the request's own link, or none.
  const inheritedLink = binding.kind !== 'unlinked' && binding.source === 'collection';
  const hasUrl = url.trim() !== '';
  const { kept } = state;

  // The counts are the STANDING source's — a pick that binds nothing
  // yet has none of its own to show.
  const standing = choice === state.choice ? state.schema : null;
  const summary = useMemo(() => {
    if (standing === null) return null;
    let count = 0;
    for (const type of standing.types.values()) {
      if (!isIntrospectionName(type.name) && !isBuiltInScalar(type.name)) count += 1;
    }
    const roots = [standing.queryType, standing.mutationType, standing.subscriptionType].filter(
      (name): name is string => name !== null,
    );
    return { count, roots };
  }, [standing]);
  const problems = choice === state.choice ? state.problems : [];

  const introspectionLines = (
    <>
      <Text type="secondary" style={{ fontSize: 12 }} data-testid="graphql-schema-stamp">
        {kept === null
          ? t('workbench.editors.graphql.schema.notIntrospected')
          : kept.url === undefined || kept.url === url
            ? t('workbench.editors.graphql.schema.fetchedAt', { when: new Date(kept.fetchedAt).toLocaleString() })
            : t('workbench.editors.graphql.schema.fetchedAtFrom', {
                when: new Date(kept.fetchedAt).toLocaleString(),
                address: kept.url,
              })}
      </Text>
      {state.failure !== null && (
        <Text type="danger" style={{ fontSize: 12 }} data-testid="graphql-schema-error">
          {t('workbench.editors.graphql.schema.introspectFailed', {
            message: introspectionFailureText(state.failure, t),
          })}
        </Text>
      )}
    </>
  );

  const specLines =
    binding.kind === 'unlinked' && graphqlSpecs.length === 0 ? (
      <SpecEmptyCta format={specFormatLabel('graphql', null)} testid="graphql-schema-spec-empty" />
    ) : binding.kind === 'unlinked' ? (
      <div style={rowStyle}>
        <Text type="secondary" style={{ fontSize: 12 }}>
          {t('workbench.editors.graphql.schema.noSpecLinked')}
        </Text>
        <Button type="link" size="small" style={linkStyle} onClick={onOpenSpecTab} data-testid="graphql-schema-spec-link">
          {t('workbench.editors.request.definition.linkInSpecTab')}
        </Button>
      </div>
    ) : (
      <>
        <div style={rowStyle}>
          {binding.kind === 'linked' && (
            <>
              <Text style={{ fontSize: 12 }} data-testid="graphql-schema-spec-name">
                {binding.spec.name}
              </Text>
              <Tag style={tagStyle}>{specSavedLabel(binding.spec)}</Tag>
              {binding.collection !== null && (
                <Text type="secondary" style={{ fontSize: 11 }}>
                  {t('workbench.editors.request.spec.fromCollection', { name: binding.collection.name })}
                </Text>
              )}
            </>
          )}
          <Button
            type="link"
            size="small"
            style={linkStyle}
            onClick={onOpenSpecTab}
            data-testid="graphql-schema-spec-link"
          >
            {t('workbench.editors.request.definition.changeInSpecTab')}
          </Button>
        </div>
        {binding.kind === 'missing' && (
          <Text type="warning" style={{ fontSize: 11 }} data-testid="graphql-schema-spec-missing">
            {t('workbench.editors.request.definition.specMissing')}
          </Text>
        )}
      </>
    );

  const askNote =
    choice !== 'introspection' || onIntrospect === undefined ? null : !hasUrl ? (
      <Text type="secondary" style={{ fontSize: 11 }}>
        {t('workbench.editors.graphql.explorer.needsUrl')}
      </Text>
    ) : blockedReason !== null ? (
      <Text type="secondary" style={{ fontSize: 11 }} data-testid="graphql-schema-blocked">
        {blockedReason}
      </Text>
    ) : null;

  return (
    <DefinitionSourceLayout
      testid="graphql-schema-tab"
      label={t('workbench.editors.graphql.schema.sourceLabel')}
      select={
        <Select
          style={{ width: '100%' }}
          value={choice}
          options={[
            {
              value: 'introspection',
              label: t('workbench.editors.graphql.schema.source.introspection'),
              disabled: inheritedLink,
            },
            { value: 'spec', label: t('workbench.editors.graphql.schema.source.spec') },
          ]}
          onChange={(next: GraphqlSchemaSourceChoice) => {
            setPending(next);
            if (next === 'introspection' && binding.kind !== 'unlinked') onUnlinkSpec();
          }}
          data-testid="graphql-schema-source"
        />
      }
      lines={choice === 'introspection' ? introspectionLines : specLines}
      ask={
        choice === 'introspection' && onIntrospect !== undefined ? (
          <Button
            size="small"
            type="primary"
            loading={state.introspecting}
            disabled={!hasUrl || blockedReason !== null}
            onClick={onIntrospect}
            data-testid="graphql-schema-introspect"
          >
            {kept !== null
              ? t('workbench.editors.request.definition.refresh')
              : t('workbench.editors.graphql.explorer.introspect')}
          </Button>
        ) : null
      }
      askNote={askNote}
      alt={
        onImportSchema !== undefined ? (
          <Button size="small" onClick={onImportSchema} data-testid="graphql-schema-import">
            {t('workbench.editors.graphql.explorer.importSchema')}
          </Button>
        ) : null
      }
      summary={
        summary !== null ? (
          <span style={rowStyle} data-testid="graphql-schema-summary">
            <Tag style={tagStyle}>{t('workbench.editors.graphql.schema.summaryTypes', { count: summary.count })}</Tag>
            {summary.roots.map((root) => (
              <Tag key={root} style={{ ...tagStyle, fontFamily: "'SF Mono', monospace" }}>
                {root}
              </Tag>
            ))}
          </span>
        ) : null
      }
      detail={
        problems.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }} data-testid="graphql-schema-problems">
            <Text type="warning" style={{ fontSize: 11 }}>
              {t('workbench.editors.graphql.schema.problems', { count: problems.length })}
            </Text>
            {problems.slice(0, 8).map((problem) => (
              <Text key={problem} type="secondary" style={{ fontSize: 11, whiteSpace: 'pre-wrap' }}>
                {problem}
              </Text>
            ))}
          </div>
        ) : null
      }
      hint={t('workbench.editors.graphql.schema.hint')}
    />
  );
};

export default GraphqlSchemaTab;
