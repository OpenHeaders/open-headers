/**
 * GrpcTargetRow — the editor header's title slot: TLS lock + authority
 * input + the method selector grouped by service with call-shape
 * glyphs. The selector takes two thirds of the row and its list is as
 * wide as it is: a list of full method names and its last line's two
 * ends want the room more than an address does.
 *
 * Once the request's definition gives methods the list is those
 * methods and its last lines, nothing else: where they come from (a
 * linked spec by its name, or the server's own answer — the name and
 * that line each a way to the Service definition tab, the server's line
 * with Generate Collection at its end), and
 * what an ask of the server is doing. A persisted method the definition
 * no longer declares stays visible as an unresolved entry instead of
 * silently blanking.
 *
 * While it gives none the list is the ways to a definition: the
 * workspace's Protobuf specs to link, the way to all of them on the
 * Service definition tab, the import of a .proto file as a spec, and,
 * where a linked spec gives nothing, the turn to the server's own
 * answer. A request its server defines has the list ask for its
 * methods by itself once open (`useGrpcMethodListAsk`).
 *
 * A linked spec's fault stands as a band over the list, with the way
 * to its details on the Service definition tab (`grpc-definition-fault`).
 */

import {
  CloudSyncOutlined,
  FileTextOutlined,
  FolderOutlined,
  ImportOutlined,
  LoadingOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import type { GrpcMethodRef } from '@openheaders/core/types';
import type { ProtoStreamingShape } from '@openheaders/core/proto';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, type RefSelectProps, Select, type SelectProps, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import { type Dispatch, type SetStateAction, useCallback, useEffect, useMemo, useRef } from 'react';
import { specSavedLabel } from '../specs/spec-said-version';
import { TemplateInput } from '../template-input';
import type { GrpcDraft } from './draft';
import GrpcTlsLock from './GrpcTlsLock';
import { grpcSpecFault } from './grpc-definition-fault';
import { reflectionFailureText } from './grpc-reflection-copy';
import type { GrpcDefinitionState } from './useGrpcDefinition';
import type { GrpcSpecBinding } from './useGrpcSpecBinding';
import {
  findMethodOption,
  GRPC_IMPORT_PROTO_VALUE,
  GRPC_MORE_SPECS_VALUE,
  GRPC_SPEC_LINK_VALUE_PREFIX,
  GRPC_STREAMING_ARROWS,
  GRPC_USE_REFLECTION_VALUE,
  parseGrpcSelectValue,
} from './method-selector';
import './grpc-method-select.css';

const { Text } = Typography;

const methodKey = (m: GrpcMethodRef): string => `${m.service}/${m.rpc}`;

/** Where a sentence names the linked spec, while the sentence is read around the name. */
const SPEC_NAME_PLACE = '\u0000';

/** How many of the workspace's specs the list names itself; the rest are a press away on the Service definition tab. */
const LISTED_SPECS = 5;

interface GrpcTargetRowProps {
  draft: GrpcDraft;
  setDraft: Dispatch<SetStateAction<GrpcDraft>>;
  spec: GrpcSpecBinding;
  /** The request's definition — the standing source's methods fill the list. */
  definition: GrpcDefinitionState;
  workspaceId: string | null;
  /** Open the hidden .proto file picker (owned by the editor — the
   *  Spec and Service definition tabs share it). Handed in only where
   *  the person may make a spec: the list has no import entry without it. */
  onImportProto?: () => void;
  /** Ask the server for its definition. Handed in only where that send
   *  is offered: the list has no ask without it. */
  onReflect?: () => void;
  /** Lets the linked spec go and asks the server — the list's turn to
   *  reflection. Handed in only where that send is offered. */
  onUseReflection?: () => void;
  /** What an offered ask waits for, in the window's words — an address,
   *  a place that can open it; null = it can go now. */
  reflectWaitsFor: string | null;
  /** Opens the Service definition tab — the reflection line's press.
   *  Handed in by the request's tab; without it the line is plain words. */
  onOpenDefinition?: () => void;
  /** Makes a collection of the server's methods — the reflection line's
   *  Generate Collection. Handed in only where there is an answer to
   *  make one from and the person may. */
  onGenerateCollection?: () => void;
  /** Opens the settings of TLS and trust — the lock's popover link. */
  onOpenTlsSettings?: () => void;
  /** The list is open — the editor's, so Invoke can open it. */
  listOpen: boolean;
  onListOpenChange: (open: boolean) => void;
}

const GrpcTargetRow: React.FC<GrpcTargetRowProps> = ({
  draft,
  setDraft,
  spec,
  definition,
  workspaceId,
  onImportProto,
  onReflect,
  onUseReflection,
  reflectWaitsFor,
  onOpenDefinition,
  onGenerateCollection,
  onOpenTlsSettings,
  listOpen,
  onListOpenChange,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const { protobufSpecs, linkedSpec, refreshDerivation } = spec;
  const { derivation } = definition;
  const reflected = definition.choice === 'reflection';

  // A list opened from outside (Invoke) takes the keyboard as one opened by a press does.
  const listRef = useRef<RefSelectProps>(null);
  useEffect(() => {
    if (listOpen) listRef.current?.focus();
  }, [listOpen]);

  const selectedOption = findMethodOption(derivation, draft.method);
  // The ways to a definition stand in the list only while it gives no method.
  const hasMethods = (derivation?.groups.length ?? 0) > 0;
  const specFault = linkedSpec ? grpcSpecFault(derivation, t) : null;

  const selectOptions = useMemo(() => {
    // Call-shape accent per streaming direction; the double-struck
    // arrow in GRPC_STREAMING_ARROWS keeps the shape readable without
    // the color.
    const streamingColors: Record<ProtoStreamingShape, string> = {
      unary: token.colorInfo,
      'server-streaming': token.colorWarning,
      'client-streaming': token.colorSuccess,
      'bidi-streaming': token.colorError,
    };
    const glyph = (streaming: ProtoStreamingShape) => (
      <span style={{ color: streamingColors[streaming], marginRight: 6 }}>{GRPC_STREAMING_ARROWS[streaming]}</span>
    );
    const groups: NonNullable<SelectProps['options']> = [];
    for (const group of derivation?.groups ?? []) {
      groups.push({
        // A service's name stands out over its methods.
        label: <span style={{ fontWeight: 600, color: token.colorTextSecondary }}>{group.service}</span>,
        options: group.options.map((option) => ({
          value: `${option.service}/${option.rpc}`,
          label: (
            <span>
              {glyph(option.streaming)}
              {option.rpc}
            </span>
          ),
          // The closed field names the call short-form: short
          // service name / rpc, glyph first. The class lets the
          // search-state CSS hide the node while filtering (antd
          // only blanks its text color; the glyph's inline accent
          // would keep painting under the typed characters).
          selectedLabel: (
            <span className="grpc-method-selected-label">
              {glyph(option.streaming)}
              {option.service.split('.').pop()} / {option.rpc}
            </span>
          ),
          title: option.rpc,
        })),
      });
    }
    if (!hasMethods) {
      const faint: React.CSSProperties = { fontSize: 11, color: token.colorTextTertiary };
      // A way that is no spec stands behind a rule of its own.
      const wayStyle: React.CSSProperties = {
        marginTop: 4,
        paddingTop: 6,
        borderTop: `${token.lineWidth}px solid ${token.colorBorderSecondary}`,
        borderRadius: 0,
      };
      const withItsLine = (icon: React.ReactNode, title: string, line: string) => (
        <span style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '2px 0', whiteSpace: 'normal' }}>
          <span>{icon}</span>
          <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.35 }}>
            <span>{title}</span>
            <span style={faint}>{line}</span>
          </span>
        </span>
      );
      if (protobufSpecs.length > 0) {
        const moreLabel = t('workbench.editors.grpc.method.moreSpecs');
        groups.push({
          label: t('workbench.editors.grpc.method.useSpecLead'),
          options: [
            ...protobufSpecs.slice(0, LISTED_SPECS).map((s) => ({
              value: `${GRPC_SPEC_LINK_VALUE_PREFIX}${s.uid}`,
              label: (
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <FileTextOutlined style={{ color: token.colorTextSecondary }} />
                  <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.name}</span>
                  <span style={faint}>{specSavedLabel(s)}</span>
                </span>
              ),
              selectedLabel: s.name,
              title: s.name,
            })),
            ...(onOpenDefinition
              ? [
                  {
                    value: GRPC_MORE_SPECS_VALUE,
                    label: <span style={{ color: token.colorLink }}>{moreLabel}</span>,
                    selectedLabel: moreLabel,
                    title: moreLabel,
                  },
                ]
              : []),
          ],
        });
      }
      if (workspaceId && onImportProto) {
        const importLabel = t('workbench.editors.grpc.method.importProto');
        groups.push({
          value: GRPC_IMPORT_PROTO_VALUE,
          className: 'grpc-method-way',
          style: wayStyle,
          label: withItsLine(<ImportOutlined />, importLabel, t('workbench.editors.grpc.method.importProtoLine')),
          selectedLabel: importLabel,
          title: importLabel,
        });
      }
      if (linkedSpec && onUseReflection) {
        const reflectLabel = t('workbench.editors.grpc.definition.reflect');
        groups.push({
          value: GRPC_USE_REFLECTION_VALUE,
          className: 'grpc-method-way',
          style: wayStyle,
          label: withItsLine(
            <CloudSyncOutlined />,
            reflectLabel,
            t('workbench.editors.grpc.method.useReflectionLine'),
          ),
          selectedLabel: reflectLabel,
          title: reflectLabel,
        });
      }
    }
    // A persisted method the definition no longer declares stays visible
    // as an unresolved entry instead of silently blanking the select.
    if (draft.method && !selectedOption) {
      const unresolvedLabel = t('workbench.editors.grpc.method.unresolvedOption', { rpc: draft.method.rpc });
      groups.push({
        label: reflected
          ? t('workbench.editors.grpc.method.unresolvedGroupReflected')
          : t('workbench.editors.grpc.method.unresolvedGroup'),
        options: [
          {
            value: methodKey(draft.method),
            label: unresolvedLabel,
            selectedLabel: unresolvedLabel,
            title: draft.method.rpc,
          },
        ],
      });
    }
    return groups;
  }, [
    hasMethods,
    linkedSpec,
    derivation,
    protobufSpecs,
    workspaceId,
    onImportProto,
    onOpenDefinition,
    onUseReflection,
    reflected,
    draft.method,
    selectedOption,
    t,
    token,
  ]);

  const handleSelectChange = useCallback(
    (value: string) => {
      const action = parseGrpcSelectValue(value);
      if (action === null) return;
      if (action.kind === 'method') {
        const method: GrpcMethodRef = action.method;
        setDraft((d) => ({ ...d, method }));
      } else if (action.kind === 'link-spec') {
        setDraft((d) => ({ ...d, specLink: { specUid: action.specUid } }));
      } else if (action.kind === 'more-specs') {
        onOpenDefinition?.();
      } else if (action.kind === 'use-reflection') {
        onUseReflection?.();
      } else {
        onImportProto?.();
      }
    },
    [setDraft, onImportProto, onOpenDefinition, onUseReflection],
  );

  // The list's last lines — where its methods come from, and what the
  // ask of the server is doing.
  const footerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    marginTop: 4,
    padding: '4px 12px 0',
    borderTop: `1px solid ${token.colorBorderSecondary}`,
  };
  const lineStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' };
  const lineText: React.CSSProperties = { fontSize: 11 };

  const { kept, reflecting, failure } = definition;
  const asking = reflecting && (kept === null || kept.url !== draft.url);
  const waitsFor = onReflect && kept === null && !reflecting && failure === null ? reflectWaitsFor : null;
  // The linked spec's name is the way to the Service definition tab: the sentence is said around it, in the
  // order each language writes it.
  const [usingSpecBefore, usingSpecAfter = ''] = t('workbench.editors.grpc.method.usingSpec', {
    name: SPEC_NAME_PLACE,
  }).split(SPEC_NAME_PLACE);
  const footer = linkedSpec ? (
    <div style={footerStyle}>
      <div style={lineStyle} data-testid="grpc-method-source">
        <Text type="secondary" style={lineText}>
          {usingSpecBefore}
          {onOpenDefinition ? (
            <button type="button" className="grpc-method-source-link" onClick={onOpenDefinition}>
              {linkedSpec.name}
            </button>
          ) : (
            linkedSpec.name
          )}
          {usingSpecAfter}
        </Text>
        <Tooltip title={t('workbench.editors.grpc.method.refreshSpec')}>
          <Button
            size="small"
            type="text"
            icon={<ReloadOutlined style={{ fontSize: 11 }} />}
            onClick={refreshDerivation}
          />
        </Tooltip>
      </div>
    </div>
  ) : reflected && (asking || (!reflecting && failure !== null) || waitsFor !== null || kept !== null) ? (
    <div style={footerStyle}>
      {asking && (
        <div style={lineStyle} data-testid="grpc-method-reflecting">
          <LoadingOutlined style={{ fontSize: 11, color: token.colorTextSecondary }} />
          <Text type="secondary" style={lineText}>
            {t('workbench.editors.grpc.method.reflecting')}
          </Text>
        </div>
      )}
      {!reflecting && failure !== null && (
        <div style={lineStyle} data-testid="grpc-method-reflect-failed">
          <Text type="danger" style={lineText}>
            {t('workbench.editors.grpc.definition.failed', { message: reflectionFailureText(failure, t) })}
          </Text>
          {onReflect && (
            <Button
              size="small"
              type="link"
              style={{ padding: 0, height: 'auto', fontSize: 11 }}
              disabled={reflectWaitsFor !== null}
              onClick={onReflect}
              data-testid="grpc-method-reflect-retry"
            >
              {t('workbench.editors.grpc.method.reflectRetry')}
            </Button>
          )}
        </div>
      )}
      {waitsFor !== null && (
        <Text type="secondary" style={lineText} data-testid="grpc-method-reflect-waits">
          {waitsFor}
        </Text>
      )}
      {kept !== null && (
        <div style={{ ...lineStyle, justifyContent: 'space-between' }}>
          <div style={lineStyle} data-testid="grpc-method-source">
            <Text type="secondary" style={lineText}>
              {onOpenDefinition ? (
                <button type="button" className="grpc-method-source-link" onClick={onOpenDefinition}>
                  {t('workbench.editors.grpc.method.usingReflection')}
                </button>
              ) : (
                t('workbench.editors.grpc.method.usingReflection')
              )}
            </Text>
            {onReflect && (
              <Tooltip title={t('workbench.editors.grpc.method.refreshReflection')}>
                <Button
                  size="small"
                  type="text"
                  icon={<ReloadOutlined style={{ fontSize: 11 }} />}
                  loading={reflecting}
                  disabled={reflectWaitsFor !== null}
                  onClick={onReflect}
                  data-testid="grpc-method-reflect-again"
                />
              </Tooltip>
            )}
          </div>
          {onGenerateCollection && (
            <Button
              size="small"
              type="link"
              icon={<FolderOutlined style={{ fontSize: 11 }} />}
              style={{ padding: 0, height: 'auto', fontSize: 11 }}
              onClick={onGenerateCollection}
              data-testid="grpc-method-generate-collection"
            >
              {t('workbench.editors.spec.generate.button')}
            </Button>
          )}
        </div>
      )}
    </div>
  ) : null;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
      <GrpcTlsLock
        tls={draft.tls}
        onToggle={() => setDraft((d) => ({ ...d, tls: !d.tls }))}
        onOpenSettings={onOpenTlsSettings}
      />
      {/* The target rides the variable plane (the WS target row's dress):
        `{{refs}}` paint, suggest and flag — the executor resolves the
        authority at Invoke. */}
      <TemplateInput
        value={draft.url}
        onChange={(url) => setDraft((d) => ({ ...d, url }))}
        placeholder={t('workbench.editors.grpc.urlPlaceholder')}
        size="small"
        flagUnresolved
        expandOnFocus
        style={{ flex: '1 1 0', minWidth: 0, fontFamily: "'SF Mono', monospace", fontSize: 12 }}
        data-testid="grpc-url-input"
      />
      <Select
        ref={listRef}
        style={{ flex: '2 1 0', minWidth: 280 }}
        placeholder={t('workbench.editors.grpc.method.placeholder')}
        // null, not undefined — an undefined value flips the antd
        // Select to uncontrolled, so a clicked link/import action
        // option would linger as the displayed label.
        value={draft.method ? methodKey(draft.method) : null}
        options={selectOptions}
        onChange={handleSelectChange}
        open={listOpen}
        onOpenChange={onListOpenChange}
        showSearch
        // The ways to a definition are rows of two lines: such a list lays its rows out by their own height.
        virtual={hasMethods}
        optionFilterProp="title"
        optionLabelProp="selectedLabel"
        // A list with no entry yet still opens on its last lines, with no "No data" over them.
        {...(footer !== null && selectOptions.length === 0 ? { notFoundContent: <span /> } : {})}
        popupRender={(menu) => (
          <>
            {specFault !== null && (
              <div
                style={{
                  margin: '0 4px 6px',
                  padding: '8px 12px',
                  borderRadius: token.borderRadiusSM,
                  background: token.colorErrorBg,
                  border: `${token.lineWidth}px solid ${token.colorErrorBorder}`,
                  fontSize: 12,
                }}
                data-testid="grpc-method-fault"
              >
                {specFault.sentence}{' '}
                {onOpenDefinition && (
                  <button
                    type="button"
                    className="grpc-method-source-link grpc-method-fault-link"
                    onClick={onOpenDefinition}
                    data-testid="grpc-method-fault-details"
                  >
                    {t('workbench.editors.grpc.method.faultDetails')}
                  </button>
                )}
              </div>
            )}
            {menu}
            {footer}
          </>
        )}
        data-testid="grpc-method-select"
      />
    </div>
  );
};

export default GrpcTargetRow;
