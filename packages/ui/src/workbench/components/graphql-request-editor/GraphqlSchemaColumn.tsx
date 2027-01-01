/**
 * GraphqlSchemaColumn — where a GraphQL request's schema comes from,
 * the gRPC definition column's sibling in the one column both have
 * (`DefinitionColumn`): the Schema tab and the Spec tab both stand on
 * it. The spec box links a `graphql` spec of the workspace (the
 * request's own ids-only `specLink`; a link inherited from the
 * collection is named in the empty box and is not the request's to
 * clear); emptied, the request's schema is what its endpoint answered
 * again. Under it, on one line, the import mints a spec from an SDL /
 * introspection file and links it, and beside it stands introspection
 * through the compile: the press that turns to it, and, once the endpoint
 * answered (kept on this device), that it is in use with the way to
 * fetch again — whose hint says when the endpoint answered, and which
 * endpoint once the request writes another.
 *
 * What stands in the way of the schema is the card on top
 * (`graphql-schema-fault`): a linked spec that is gone, why the last
 * fetch gave nothing, what the standing source leaves unread. "Try
 * again" reads the spec again, or fetches again — a try that waits for
 * as long as the endpoint takes.
 */

import { CheckCircleFilled, CloudSyncOutlined, ReloadOutlined } from '@ant-design/icons';
import type { RequestSpecLink } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import DefinitionColumn from '../shared/DefinitionColumn';
import SpecBox from '../shared/SpecBox';
import { specFormatLabel } from '../specs/spec-format-labels';
import { graphqlSchemaFault } from './graphql-schema-fault';
import type { GraphqlSchemaState } from './use-graphql-schema';
import type { GraphqlSpecBindingState } from './useGraphqlSpecBinding';

const { Text } = Typography;

/** The test ids of the column's parts, by the tab it stands as. */
interface GraphqlSchemaColumnIds {
  column: string;
  box: string;
  /** The lead of the introspection line's ids. */
  line: string;
}

export interface GraphqlSchemaColumnProps {
  state: GraphqlSchemaState;
  specs: GraphqlSpecBindingState;
  /** The request's OWN link — the box's value (an inherited link leaves it empty). */
  specLink: RequestSpecLink | undefined;
  /** The endpoint as the request writes it now. */
  url: string;
  /** Fetches the schema. Handed in only where that send is offered: the
   *  column has no fetch without it. */
  onIntrospect?: () => void;
  /** Why an offered fetch cannot go now — no place can send it; null = it can. */
  blockedReason: string | null;
  /** Links a spec of the workspace (the box's pick). */
  onLinkSpec: (specUid: string) => void;
  /** Clears the request's own link (the box emptied, the turn to introspection). */
  onUnlinkSpec: () => void;
  /** Opens the editor's schema file picker. Handed in only where the
   *  person may make a spec: the column has no import without it. */
  onImportSchema?: () => void;
}

interface ColumnProps extends GraphqlSchemaColumnProps {
  ids: GraphqlSchemaColumnIds;
  /** What the tab reads from the linked spec. */
  children?: React.ReactNode;
}

const GraphqlSchemaColumn: React.FC<ColumnProps> = ({
  state,
  specs,
  specLink,
  url,
  onIntrospect,
  blockedReason,
  onLinkSpec,
  onUnlinkSpec,
  onImportSchema,
  ids,
  children,
}) => {
  const t = useT();
  const { token } = theme.useToken();
  const { binding, graphqlSpecs } = specs;
  const linked = binding.kind !== 'unlinked';
  // A link inherited from the collection is not the request's to
  // clear — introspection needs the request's own link, or none.
  const inheritedLink = binding.kind !== 'unlinked' && binding.source === 'collection';
  const inheritedSpecName = binding.kind === 'linked' && binding.source === 'collection' ? binding.spec.name : null;
  const hasUrl = url.trim() !== '';
  const { kept } = state;
  const canAsk = hasUrl && blockedReason === null;

  const said = graphqlSchemaFault(state, binding, t);
  // A spec is read again; the endpoint is asked again, where the fetch can go. A spec that is gone has nothing to try.
  const retrySpec = binding.kind === 'linked' ? state.refresh : undefined;
  const retry = linked ? retrySpec : canAsk ? onIntrospect : undefined;
  const fault =
    said === null
      ? null
      : { ...said, ...(retry !== undefined ? { onRetry: retry } : {}), retrying: !linked && state.introspecting };

  // The turn to what the endpoint answers: the request's own link is let go first.
  const turnToIntrospection = onIntrospect !== undefined && (
    <Button
      type="link"
      size="small"
      icon={<CloudSyncOutlined />}
      style={{ padding: 0, height: 'auto' }}
      loading={state.introspecting}
      disabled={!canAsk || inheritedLink}
      onClick={() => {
        if (linked) onUnlinkSpec();
        onIntrospect();
      }}
      data-testid={`${ids.line}-introspect`}
    >
      {t('workbench.editors.graphql.explorer.introspect')}
    </Button>
  );
  const waitsFor = onIntrospect !== undefined && !canAsk && (
    <Text type="secondary" style={{ fontSize: 11 }} data-testid={`${ids.line}-blocked`}>
      {hasUrl ? blockedReason : t('workbench.editors.graphql.explorer.needsUrl')}
    </Text>
  );

  const introspection =
    linked || kept === null ? (
      onIntrospect !== undefined ? (
        <>
          {turnToIntrospection}
          {waitsFor}
        </>
      ) : null
    ) : (
      <>
        <CheckCircleFilled style={{ fontSize: 16, color: token.colorText }} />
        <Text data-testid={`${ids.line}-in-use`}>{t('workbench.editors.graphql.schema.usingIntrospection')}</Text>
        {onIntrospect !== undefined && (
          <Tooltip
            title={
              <span data-testid={`${ids.line}-stamp`}>
                {kept.url === undefined || kept.url === url
                  ? t('workbench.editors.graphql.schema.fetchedAt', {
                      when: new Date(kept.fetchedAt).toLocaleString(),
                    })
                  : t('workbench.editors.graphql.schema.fetchedAtFrom', {
                      when: new Date(kept.fetchedAt).toLocaleString(),
                      address: kept.url,
                    })}
                <br />
                {t('workbench.editors.request.definition.refresh')}
              </span>
            }
          >
            <Button
              size="small"
              type="text"
              icon={<ReloadOutlined />}
              aria-label={t('workbench.editors.request.definition.refresh')}
              loading={state.introspecting}
              disabled={!canAsk}
              onClick={onIntrospect}
              data-testid={`${ids.line}-introspect-again`}
            />
          </Tooltip>
        )}
        {waitsFor}
      </>
    );

  return (
    <DefinitionColumn
      testid={ids.column}
      fault={fault}
      box={
        <SpecBox
          testid={ids.box}
          specs={graphqlSpecs}
          value={specLink?.specUid ?? null}
          placeholder={
            inheritedSpecName !== null
              ? t('workbench.editors.request.spec.inheritedPlaceholder', { name: inheritedSpecName })
              : t('workbench.editors.graphql.spec.selectPlaceholder')
          }
          format={specFormatLabel('graphql', null)}
          onChange={(specUid) => (specUid === undefined ? onUnlinkSpec() : onLinkSpec(specUid))}
          onRefresh={state.refresh}
          readAt={state.readAt}
        />
      }
      importLabel={t('workbench.editors.graphql.explorer.importSchema')}
      {...(onImportSchema !== undefined ? { onImport: onImportSchema } : {})}
      second={introspection}
    >
      {children}
    </DefinitionColumn>
  );
};

export default GraphqlSchemaColumn;
