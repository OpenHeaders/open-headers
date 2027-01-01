/**
 * GrpcServiceDefinitionTab — the Service definition tab: where the
 * request's definition comes from, in the one column such a tab has
 * (`DefinitionColumn`). The spec box links a Protobuf spec of the
 * workspace; emptied, the request is defined by its server's own answer
 * again. Under it the import mints a spec from a .proto file and links
 * it, and under the rule stands server reflection: the press that turns
 * to it, and, once the server answered, that it is in use with the way
 * to ask again — whose hint says when the server answered, and from
 * which address once the request writes another.
 *
 * What stands in the way of the definition is the card on top
 * (`grpc-definition-fault`): a linked spec's unresolved import, a file
 * that does not read, a spec that is gone; why the server gave nothing,
 * or the names it kept back. "Try again" reads the spec again, or asks
 * the server again.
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

interface GrpcServiceDefinitionTabProps {
  state: GrpcDefinitionState;
  spec: GrpcSpecBinding;
  /** The server address as the request writes it now. */
  url: string;
  /** Asks the server. Handed in only where that send is offered: the
   *  tab has no ask without it. */
  onReflect?: () => void;
  /** Why an offered ask cannot go now — no place can open it; null = it can. */
  blockedReason: string | null;
  /** Links a spec of the workspace (the box's pick). */
  onLinkSpec: (specUid: string) => void;
  /** Clears the request's link (the box emptied, the turn to reflection). */
  onUnlinkSpec: () => void;
  /** Opens the editor's .proto file picker. Handed in only where the
   *  person may make a spec: the tab has no import without it. */
  onImportProto?: () => void;
}

const GrpcServiceDefinitionTab: React.FC<GrpcServiceDefinitionTabProps> = ({
  state,
  spec,
  url,
  onReflect,
  blockedReason,
  onLinkSpec,
  onUnlinkSpec,
  onImportProto,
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
  const fault = said === null ? null : { ...said, ...(retry !== undefined ? { onRetry: retry } : {}) };

  // The turn to the server's own answer: a linked spec is let go first.
  const turnToReflection = onReflect !== undefined && (
    <Button
      type="text"
      size="small"
      icon={<CloudSyncOutlined />}
      style={{ paddingInline: 0 }}
      loading={state.reflecting}
      disabled={!canAsk}
      onClick={() => {
        if (linked) onUnlinkSpec();
        onReflect();
      }}
      data-testid="grpc-definition-reflect"
    >
      {t('workbench.editors.grpc.definition.reflect')}
    </Button>
  );
  const waitsFor = onReflect !== undefined && !canAsk && (
    <Text type="secondary" style={{ fontSize: 11 }} data-testid="grpc-definition-blocked">
      {hasUrl ? blockedReason : t('workbench.editors.grpc.definition.needsUrl')}
    </Text>
  );

  const server =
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
        <Text data-testid="grpc-definition-in-use">{t('workbench.editors.grpc.method.usingReflection')}</Text>
        {onReflect !== undefined && (
          <Tooltip
            title={
              <span data-testid="grpc-definition-stamp">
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
              data-testid="grpc-definition-reflect-again"
            />
          </Tooltip>
        )}
        {waitsFor}
      </>
    );

  return (
    <DefinitionColumn
      testid="grpc-definition-tab"
      fault={fault}
      box={
        <SpecBox
          testid="grpc-definition-spec"
          specs={spec.protobufSpecs}
          value={spec.linkedSpec?.uid ?? null}
          placeholder={t('workbench.editors.grpc.spec.selectPlaceholder')}
          format={specFormatLabel('protobuf', null)}
          onChange={(specUid) => (specUid === undefined ? onUnlinkSpec() : onLinkSpec(specUid))}
          onRefresh={spec.refreshDerivation}
        />
      }
      importLabel={t('workbench.editors.grpc.method.importProto')}
      {...(onImportProto !== undefined ? { onImport: onImportProto } : {})}
      server={server}
    />
  );
};

export default GrpcServiceDefinitionTab;
