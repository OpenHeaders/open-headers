/**
 * GrpcTargetRow — the editor header's title slot: TLS lock + authority
 * input + the method selector grouped by service with call-shape
 * glyphs. The selector takes two thirds of the row and its list is as
 * wide as it is: a list of full method names and its last line's two
 * ends want the room more than an address does. The selector is also the definition's entry point in EVERY
 * state — workspace protobuf specs offer to link inline (linked, the
 * other specs read as a switch), an import-a-.proto action mints a
 * spec and links it, and a request its server defines has the list ask
 * for its methods by itself once open (`useGrpcMethodListAsk`): the
 * list's last lines say the ask is out, why it gave nothing with the
 * way to ask again, what it waits for, and — once an answer is kept —
 * that the server's own reflection is in use, the line a way to the
 * Service definition tab, with Generate Collection at its end; a
 * persisted method the definition no
 * longer declares stays visible as an unresolved entry instead of
 * silently blanking.
 */

import { FolderOutlined, LoadingOutlined, ReloadOutlined } from '@ant-design/icons';
import type { GrpcMethodRef } from '@openheaders/core/types';
import type { ProtoStreamingShape } from '@openheaders/core/proto';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, type RefSelectProps, Select, type SelectProps, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import { type Dispatch, type SetStateAction, useCallback, useEffect, useMemo, useRef } from 'react';
import { TemplateInput } from '../template-input';
import type { GrpcDraft } from './draft';
import GrpcTlsLock from './GrpcTlsLock';
import { reflectionFailureText } from './grpc-reflection-copy';
import type { GrpcDefinitionState } from './useGrpcDefinition';
import type { GrpcSpecBinding } from './useGrpcSpecBinding';
import {
  findMethodOption,
  GRPC_IMPORT_PROTO_VALUE,
  GRPC_SPEC_LINK_VALUE_PREFIX,
  GRPC_STREAMING_ARROWS,
  parseGrpcSelectValue,
} from './method-selector';
import './grpc-method-select.css';

const { Text } = Typography;

const methodKey = (m: GrpcMethodRef): string => `${m.service}/${m.rpc}`;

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
        label: group.service,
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
    // The selector is the spec entry point in every state: link a
    // workspace protobuf spec inline (linked, the OTHER specs read as
    // a switch), or import a .proto file as one.
    const linkableSpecs = protobufSpecs.filter((s) => s.uid !== linkedSpec?.uid);
    if (linkableSpecs.length > 0) {
      groups.push({
        label: t('workbench.editors.grpc.method.linkGroup'),
        options: linkableSpecs.map((s) => ({
          value: `${GRPC_SPEC_LINK_VALUE_PREFIX}${s.uid}`,
          label: s.name,
          selectedLabel: s.name,
          title: s.name,
        })),
      });
    }
    if (workspaceId && onImportProto) {
      const importLabel = t('workbench.editors.grpc.method.importProto');
      groups.push({
        value: GRPC_IMPORT_PROTO_VALUE,
        label: importLabel,
        selectedLabel: importLabel,
        title: importLabel,
      });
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
    linkedSpec,
    derivation,
    protobufSpecs,
    workspaceId,
    onImportProto,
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
      } else {
        onImportProto?.();
      }
    },
    [setDraft, onImportProto],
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
  const footer = linkedSpec ? (
    <div style={footerStyle}>
      <div style={lineStyle} data-testid="grpc-method-source">
        <Text type="secondary" style={lineText}>
          {t('workbench.editors.grpc.method.usingSpec', { name: linkedSpec.name })}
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
        optionFilterProp="title"
        optionLabelProp="selectedLabel"
        // A list with no entry yet still opens on its last lines, with no "No data" over them.
        {...(footer !== null && selectOptions.length === 0 ? { notFoundContent: <span /> } : {})}
        popupRender={(menu) => (
          <>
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
