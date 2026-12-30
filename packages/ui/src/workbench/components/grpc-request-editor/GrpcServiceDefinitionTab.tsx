/**
 * GrpcServiceDefinitionTab — the Service definition tab: where the
 * request's definition comes from, the GraphQL Schema tab's sibling in
 * the arrangement both share (`DefinitionSourceLayout`). The source
 * select holds the two resolvable sources — server reflection (the
 * request asks its own server, the answer kept on this device) and a
 * linked Protobuf spec — plus the import affordance that mints a spec
 * from a .proto file and links it.
 *
 * Reflection shows when the server answered (and from which address,
 * once the request writes another), the ask that becomes Refresh, and
 * why the last ask gave nothing, as the window says it
 * (`grpc-reflection-copy.ts`). The linked-spec source names the spec —
 * the LINK itself is the Spec tab's, so this tab points there instead
 * of carrying a second picker; picking reflection while a spec is
 * linked clears the link (a save-worthy change). The standing
 * definition reports its counts, the names the server refused and what
 * does not resolve; beside a reflected definition's counts stands
 * Generate Collection, which makes a collection of the server's methods
 * (`useGrpcCollectionFromReflection`).
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Select, Tag, Typography } from 'antd';
import type React from 'react';
import { useState } from 'react';
import DefinitionSourceLayout from '../shared/DefinitionSourceLayout';
import SpecEmptyCta from '../shared/SpecEmptyCta';
import { specFormatLabel } from '../specs/spec-format-labels';
import { specSavedLabel } from '../specs/spec-said-version';
import { reflectionFailureText } from './grpc-reflection-copy';
import type { GrpcDefinitionSourceChoice, GrpcDefinitionState } from './useGrpcDefinition';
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
  /** Clears the request's link (the reflection pick). */
  onUnlinkSpec: () => void;
  /** Opens the editor's .proto file picker. Handed in only where the
   *  person may make a spec: the tab has no import without it. */
  onImportProto?: () => void;
  /** Switches the editor to the Spec tab — where the link is set. */
  onOpenSpecTab: () => void;
  /** Makes a collection of the server's methods. Handed in only where
   *  there is an answer to make one from and the person may: the tab
   *  has no Generate Collection without it. */
  onGenerateCollection?: () => void;
  /** That collection is being made. */
  generating?: boolean;
}

const linkStyle: React.CSSProperties = { padding: 0, fontSize: 12, height: 'auto' };
const rowStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' };
const tagStyle: React.CSSProperties = { margin: 0, fontSize: 11 };

const GrpcServiceDefinitionTab: React.FC<GrpcServiceDefinitionTabProps> = ({
  state,
  spec,
  url,
  onReflect,
  blockedReason,
  onUnlinkSpec,
  onImportProto,
  onOpenSpecTab,
  onGenerateCollection,
  generating = false,
}) => {
  const t = useT();
  const linked = state.choice === 'spec';
  // The select's own pick while no spec is linked — a link makes the
  // choice the request's.
  const [pending, setPending] = useState<GrpcDefinitionSourceChoice | null>(null);
  const choice: GrpcDefinitionSourceChoice = linked ? 'spec' : (pending ?? 'reflection');
  const hasUrl = url.trim() !== '';
  const { kept, derivation } = state;

  const reflectionLines = (
    <>
      <Text type="secondary" style={{ fontSize: 12 }} data-testid="grpc-definition-stamp">
        {kept === null
          ? t('workbench.editors.grpc.definition.notReflected')
          : kept.url === url
            ? t('workbench.editors.grpc.definition.reflectedAt', { when: new Date(kept.fetchedAt).toLocaleString() })
            : t('workbench.editors.grpc.definition.reflectedAtFrom', {
                when: new Date(kept.fetchedAt).toLocaleString(),
                address: kept.url,
              })}
      </Text>
      {state.failure !== null && (
        <Text type="danger" style={{ fontSize: 12 }} data-testid="grpc-definition-error">
          {t('workbench.editors.grpc.definition.failed', { message: reflectionFailureText(state.failure, t) })}
        </Text>
      )}
    </>
  );

  const specLines =
    !linked && spec.protobufSpecs.length === 0 ? (
      <SpecEmptyCta format={specFormatLabel('protobuf', null)} testid="grpc-definition-spec-empty" />
    ) : !linked ? (
      <div style={rowStyle}>
        <Text type="secondary" style={{ fontSize: 12 }}>
          {t('workbench.editors.grpc.definition.noSpecLinked')}
        </Text>
        <Button type="link" size="small" style={linkStyle} onClick={onOpenSpecTab} data-testid="grpc-definition-spec-link">
          {t('workbench.editors.request.definition.linkInSpecTab')}
        </Button>
      </div>
    ) : (
      <>
        <div style={rowStyle}>
          {spec.linkedSpec !== null && (
            <>
              <Text style={{ fontSize: 12 }} data-testid="grpc-definition-spec-name">
                {spec.linkedSpec.name}
              </Text>
              <Tag style={tagStyle}>{specSavedLabel(spec.linkedSpec)}</Tag>
            </>
          )}
          <Button
            type="link"
            size="small"
            style={linkStyle}
            onClick={onOpenSpecTab}
            data-testid="grpc-definition-spec-link"
          >
            {t('workbench.editors.request.definition.changeInSpecTab')}
          </Button>
        </div>
        {spec.linkedSpec === null && (
          <Text type="warning" style={{ fontSize: 11 }} data-testid="grpc-definition-spec-missing">
            {t('workbench.editors.request.definition.specMissing')}
          </Text>
        )}
      </>
    );

  const askNote =
    choice !== 'reflection' || onReflect === undefined ? null : !hasUrl ? (
      <Text type="secondary" style={{ fontSize: 11 }}>
        {t('workbench.editors.grpc.definition.needsUrl')}
      </Text>
    ) : blockedReason !== null ? (
      <Text type="secondary" style={{ fontSize: 11 }} data-testid="grpc-definition-blocked">
        {blockedReason}
      </Text>
    ) : null;

  // The counts are the STANDING source's — a pick that binds nothing
  // yet has none of its own to show.
  const standing = choice === state.choice ? derivation : null;
  const refused = choice === 'reflection' ? (kept?.definition.refused ?? []) : [];

  return (
    <DefinitionSourceLayout
      testid="grpc-definition-tab"
      label={t('workbench.editors.grpc.definition.sourceLabel')}
      select={
        <Select
          style={{ width: '100%' }}
          value={choice}
          options={[
            { value: 'reflection', label: t('workbench.editors.grpc.definition.source.reflection') },
            { value: 'spec', label: t('workbench.editors.grpc.definition.source.spec') },
          ]}
          onChange={(next: GrpcDefinitionSourceChoice) => {
            setPending(next);
            if (next === 'reflection' && linked) onUnlinkSpec();
          }}
          data-testid="grpc-definition-source"
        />
      }
      lines={choice === 'reflection' ? reflectionLines : specLines}
      ask={
        choice === 'reflection' && onReflect !== undefined ? (
          <Button
            size="small"
            type="primary"
            loading={state.reflecting}
            disabled={!hasUrl || blockedReason !== null}
            onClick={onReflect}
            data-testid="grpc-definition-reflect"
          >
            {kept !== null
              ? t('workbench.editors.request.definition.refresh')
              : t('workbench.editors.grpc.definition.reflect')}
          </Button>
        ) : null
      }
      askNote={askNote}
      alt={
        onImportProto !== undefined ? (
          <Button size="small" onClick={onImportProto} data-testid="grpc-definition-import">
            {t('workbench.editors.grpc.method.importProto')}
          </Button>
        ) : null
      }
      summary={
        standing !== null ? (
          <span style={rowStyle} data-testid="grpc-definition-summary">
            <Tag style={tagStyle}>
              {t('workbench.editors.grpc.definition.services', { count: standing.groups.length })}
            </Tag>
            <Tag style={tagStyle}>
              {t('workbench.editors.grpc.definition.methods', {
                count: standing.groups.reduce((n, group) => n + group.options.length, 0),
              })}
            </Tag>
            {choice === 'reflection' && onGenerateCollection !== undefined && (
              <Button
                size="small"
                style={{ fontSize: 11 }}
                loading={generating}
                onClick={onGenerateCollection}
                data-testid="grpc-definition-generate-collection"
              >
                {t('workbench.editors.spec.generate.button')}
              </Button>
            )}
          </span>
        ) : null
      }
      detail={
        standing !== null &&
        (refused.length > 0 || standing.parseFailures.length > 0 || standing.issues.length > 0) ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }} data-testid="grpc-definition-problems">
            {refused.map((name) => (
              <Text key={`refused:${name.name}`} type="warning" style={{ fontSize: 11 }}>
                {t('workbench.editors.grpc.definition.refusedName', {
                  name: name.name,
                  message: name.message,
                  code: name.code,
                })}
              </Text>
            ))}
            {standing.parseFailures.map((failure) => (
              <Text key={`file:${failure.path}`} type="warning" style={{ fontSize: 11 }}>
                {t('workbench.editors.grpc.spec.parseFailure', { path: failure.path, message: failure.message })}
              </Text>
            ))}
            {standing.issues.map((issue) => (
              <Text key={`${issue.kind}:${issue.scope}:${issue.reference}`} type="warning" style={{ fontSize: 11 }}>
                {t('workbench.editors.grpc.spec.issue', { kind: issue.kind, reference: issue.reference })}
              </Text>
            ))}
          </div>
        ) : null
      }
      hint={t('workbench.editors.grpc.definition.hint')}
    />
  );
};

export default GrpcServiceDefinitionTab;
