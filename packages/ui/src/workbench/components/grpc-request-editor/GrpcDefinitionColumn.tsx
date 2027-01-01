/**
 * GrpcDefinitionColumn — where a gRPC request's definition comes from,
 * in the one column such a tab has (`DefinitionColumn`): the Service
 * definition tab and the Spec tab both stand on it. The spec box links
 * a Protobuf spec of the workspace; emptied, the request is defined by
 * its server's own answer again. Under it, on one line, the import mints
 * a spec from a .proto file and links it, and beside it stands server
 * reflection: the press that turns to it, and, once the server answered, that it is
 * in use with the way to ask again — whose hint says when the server
 * answered, and from which address once the request writes another.
 *
 * What stands in the way of the definition is the card on top
 * (`grpc-definition-fault`): a linked spec's unresolved import, a file
 * that does not read, a spec that is gone; why the server gave nothing,
 * or the names it kept back. "Try again" reads the spec again, or asks
 * the server again — a try that waits for as long as the server takes.
 */

import { CheckCircleFilled, CloudSyncOutlined, ReloadOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import DefinitionColumn from '../shared/DefinitionColumn';
import SpecBox from '../shared/SpecBox';
import { specFormatLabel } from '../specs/spec-format-labels';
import { grpcDefinitionFault } from './grpc-definition-fault';
import type { GrpcDefinitionState } from './useGrpcDefinition';
import type { GrpcSpecBinding } from './useGrpcSpecBinding';

const { Text } = Typography;

/** The test ids of the column's parts, by the tab it stands as. */
interface GrpcDefinitionColumnIds {
  column: string;
  box: string;
  /** The lead of the reflection line's ids. */
  line: string;
}

export interface GrpcDefinitionColumnProps {
  state: GrpcDefinitionState;
  spec: GrpcSpecBinding;
  /** The server address as the request writes it now. */
  url: string;
  /** Asks the server. Handed in only where that send is offered: the
   *  column has no ask without it. */
  onReflect?: () => void;
  /** Why an offered ask cannot go now — no place can open it; null = it can. */
  blockedReason: string | null;
  /** Links a spec of the workspace (the box's pick). */
  onLinkSpec: (specUid: string) => void;
  /** Clears the request's link (the box emptied, the turn to reflection). */
  onUnlinkSpec: () => void;
  /** Opens the editor's .proto file picker. Handed in only where the
   *  person may make a spec: the column has no import without it. */
  onImportProto?: () => void;
}

interface ColumnProps extends GrpcDefinitionColumnProps {
  ids: GrpcDefinitionColumnIds;
  /** What the tab reads from the linked spec. */
  children?: React.ReactNode;
}

const GrpcDefinitionColumn: React.FC<ColumnProps> = ({
  state,
  spec,
  url,
  onReflect,
  blockedReason,
  onLinkSpec,
  onUnlinkSpec,
  onImportProto,
  ids,
  children,
}) => {
  const t = useT();
  const { token } = theme.useToken();
  const linked = state.choice === 'spec';
  const hasUrl = url.trim() !== '';
  const { kept } = state;
  const canAsk = hasUrl && blockedReason === null;

  const said = grpcDefinitionFault(state, spec, t);
  // A spec is read again; the server is asked again, where the ask can go. A spec that is gone has nothing to try.
  const retrySpec = spec.linkedSpec !== null ? spec.refreshDerivation : undefined;
  const retry = linked ? retrySpec : canAsk ? onReflect : undefined;
  const fault =
    said === null
      ? null
      : { ...said, ...(retry !== undefined ? { onRetry: retry } : {}), retrying: !linked && state.reflecting };

  // The turn to the server's own answer: a linked spec is let go first.
  const turnToReflection = onReflect !== undefined && (
    <Button
      type="link"
      size="small"
      icon={<CloudSyncOutlined />}
      style={{ padding: 0, height: 'auto' }}
      loading={state.reflecting}
      disabled={!canAsk}
      onClick={() => {
        if (linked) onUnlinkSpec();
        onReflect();
      }}
      data-testid={`${ids.line}-reflect`}
    >
      {t('workbench.editors.grpc.definition.reflect')}
    </Button>
  );
  const waitsFor = onReflect !== undefined && !canAsk && (
    <Text type="secondary" style={{ fontSize: 11 }} data-testid={`${ids.line}-blocked`}>
      {hasUrl ? blockedReason : t('workbench.editors.grpc.definition.needsUrl')}
    </Text>
  );

  const reflection =
    linked || kept === null ? (
      onReflect !== undefined ? (
        <>
          {turnToReflection}
          {waitsFor}
        </>
      ) : null
    ) : (
      <>
        <CheckCircleFilled style={{ fontSize: 16, color: token.colorText }} />
        <Text data-testid={`${ids.line}-in-use`}>{t('workbench.editors.grpc.method.usingReflection')}</Text>
        {onReflect !== undefined && (
          <Tooltip
            title={
              <span data-testid={`${ids.line}-stamp`}>
                {kept.url === url
                  ? t('workbench.editors.grpc.definition.reflectedAt', {
                      when: new Date(kept.fetchedAt).toLocaleString(),
                    })
                  : t('workbench.editors.grpc.definition.reflectedAtFrom', {
                      when: new Date(kept.fetchedAt).toLocaleString(),
                      address: kept.url,
                    })}
                <br />
                {t('workbench.editors.grpc.method.refreshReflection')}
              </span>
            }
          >
            <Button
              size="small"
              type="text"
              icon={<ReloadOutlined />}
              aria-label={t('workbench.editors.grpc.method.refreshReflection')}
              loading={state.reflecting}
              disabled={!canAsk}
              onClick={onReflect}
              data-testid={`${ids.line}-reflect-again`}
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
          specs={spec.protobufSpecs}
          value={spec.linkedSpec?.uid ?? null}
          placeholder={t('workbench.editors.grpc.spec.selectPlaceholder')}
          format={specFormatLabel('protobuf', null)}
          onChange={(specUid) => (specUid === undefined ? onUnlinkSpec() : onLinkSpec(specUid))}
          onRefresh={spec.refreshDerivation}
          readAt={spec.readAt}
        />
      }
      importLabel={t('workbench.editors.grpc.method.importProto')}
      {...(onImportProto !== undefined ? { onImport: onImportProto } : {})}
      second={reflection}
    >
      {children}
    </DefinitionColumn>
  );
};

export default GrpcDefinitionColumn;
