/**
 * GenerateCollectionModal — the spec editor's Generate Collection
 * action (the API-specs plan Phase E).
 *
 * Generation reuses the import machinery wholesale (§4 law): the SAVED
 * canonical spec source parses through `parseOpenApi` (response
 * examples stay off — the file-import examples write-leg residual
 * gates them) and lands through the shared collection-landing loop
 * (`land-collections.ts`) — the exact path the OpenAPI import modal
 * rides. Five choices shape what is made; each redraws the tree beside
 * them from that same parse, so what the dialog shows is what lands.
 * The generated collection then records its `specLink` ({specUid,
 * sourceHash}, and the choices that differ from the baseline) so the
 * toolbar popover lists it, drift can be judged and a later update
 * parses the document the same way; the structured report persists
 * like every import (nothing lossless presents as loss).
 */

import { ImportOutlined } from '@ant-design/icons';
import { hostBridge } from '@openheaders/core/bridge';
import {
  hashImportSource,
  type ImportReport,
  keptSpecGenerationChoices,
  OpenApiParseError,
  type OpenApiParseResult,
  parseOpenApi,
  type ResolvedSpecGenerationChoices,
  recordDrop,
  SPEC_GENERATION_BASELINE,
} from '@openheaders/core/import';
import type { Spec } from '@openheaders/core/types';
import { Alert, App as AntApp, Button, Divider, Input, Modal, Segmented, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import ImportReportPanel from '../import/ImportReportPanel';
import { landSectionedCollections, type SectionedCollection } from '../import/land-collections';
import PlannedCollectionTreeView from '../import/PlannedCollectionTreeView';
import { plannedCollectionTree } from '../import/planned-collection-tree';
import { SectionHeader } from '../sidebar/SectionHeader';

interface GenerateCollectionModalProps {
  open: boolean;
  spec: Spec;
  /** Saved canonical root-file source — never the live editor buffer. */
  content: string;
  /** The editor buffer has unsaved changes — surfaces the hint that
   *  generation reads the saved document. */
  editorDirty: boolean;
  onCancel: () => void;
  onGenerated?: (collectionUid: string) => void;
}

type Stage = { kind: 'parsed'; result: OpenApiParseResult } | { kind: 'error'; message: string };

interface ChoiceRowProps<V extends string> {
  label: string;
  help: string;
  value: V;
  options: Array<{ value: V; label: string }>;
  onChange: (value: V) => void;
  testid: string;
}

/** One choice: its name, one line on what it decides, and the values side by side. */
function ChoiceRow<V extends string>({ label, help, value, options, onChange, testid }: ChoiceRowProps<V>) {
  const { token } = theme.useToken();
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) auto',
        gap: '2px 12px',
        alignItems: 'center',
        padding: '7px 0',
        borderBottom: `1px solid ${token.colorSplit}`,
      }}
    >
      <Typography.Text strong style={{ fontSize: 12 }}>
        {label}
      </Typography.Text>
      <span style={{ gridColumn: 2, gridRow: '1 / span 2', justifySelf: 'end' }}>
        <Segmented size="small" value={value} onChange={onChange} options={options} data-testid={testid} />
      </span>
      <Typography.Text type="secondary" style={{ fontSize: 11, gridColumn: 1 }}>
        {help}
      </Typography.Text>
    </div>
  );
}

const GenerateCollectionModal: React.FC<GenerateCollectionModalProps> = ({
  open,
  spec,
  content,
  editorDirty,
  onCancel,
  onGenerated,
}) => {
  const { token } = theme.useToken();
  const { message } = AntApp.useApp();
  const t = useT();
  const requestsApi = useRequests();

  const [choices, setChoices] = useState<ResolvedSpecGenerationChoices>(SPEC_GENERATION_BASELINE);
  // Null until typed: the name then reads the document's own title.
  const [typedName, setTypedName] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: each opening, and each saved text, starts from the baseline
  useEffect(() => {
    if (!open) return;
    setChoices(SPEC_GENERATION_BASELINE);
    setTypedName(null);
    setMoreOpen(false);
    setBusy(false);
  }, [open, content]);

  // One parse a choice: the tree, the counts, the notes and what lands
  // are all this result. Examples stay off (§2) — same posture as the
  // import modal's OpenAPI path; the parser keeps the honest note.
  const stage = useMemo<Stage | null>(() => {
    if (!open) return null;
    try {
      return { kind: 'parsed', result: parseOpenApi(content, { choices }) };
    } catch (err) {
      return { kind: 'error', message: err instanceof OpenApiParseError ? err.message : String(err) };
    }
  }, [open, content, choices]);

  const result = stage?.kind === 'parsed' ? stage.result : null;
  const name = typedName ?? result?.collectionName ?? '';
  const tree = useMemo(() => (result === null ? null : plannedCollectionTree(result)), [result]);

  const canGenerate = result !== null && !busy && name.trim().length > 0;

  const choose = <K extends keyof ResolvedSpecGenerationChoices>(key: K, value: ResolvedSpecGenerationChoices[K]) =>
    setChoices((prev) => ({ ...prev, [key]: value }));

  const handleGenerate = useCallback(async () => {
    if (result === null || busy) return;
    const trimmed = name.trim();
    if (trimmed.length === 0) return;
    setBusy(true);
    try {
      const sourceHash = await hashImportSource(content);
      const report: ImportReport = { ...result.report, sourceHash };
      const section: SectionedCollection = {
        name: trimmed,
        ...(result.collectionAuth !== undefined ? { auth: result.collectionAuth } : {}),
        ...(result.collectionVariables.length > 0 ? { variables: result.collectionVariables } : {}),
        folders: result.folders,
        requests: result.requests,
      };
      const landed = await landSectionedCollections(
        [section],
        [trimmed],
        {
          createCollection: async (n) => {
            const c = await requestsApi.createCollection(n);
            return c ? { uid: c.uid, path: c.path } : null;
          },
          createFolder: async (n, parentPath) => {
            const f = await requestsApi.createFolder(n, parentPath);
            return f ? { uid: f.uid, path: f.path } : null;
          },
          setCollectionAuth: requestsApi.setCollectionAuth,
          setCollectionVariables: requestsApi.setCollectionVariables,
          createRequest: async ({ name: reqName, parentPath, seed }) => {
            const r = await requestsApi.createRequest({ name: reqName, parentPath, seed });
            return r ? { uid: r.uid } : null;
          },
        },
        report,
      );
      const collectionUid = landed.collectionUids[0] ?? null;
      if (!collectionUid) {
        message.error(t('workbench.editors.spec.generate.failed'));
        void hostBridge.call('recordImportReport', { report }).catch(() => undefined);
        return;
      }
      const kept = keptSpecGenerationChoices(choices);
      const linked = await requestsApi.setCollectionSpecLink(collectionUid, {
        specUid: spec.uid,
        sourceHash,
        ...(kept !== undefined ? { choices: kept } : {}),
      });
      if (!linked) {
        recordDrop(report, {
          path: 'collections[0].specLink',
          reason: 'The generated collection could not record its spec link — it will not appear under Collections.',
          tracking: 'PERMANENT: write-path failure',
        });
        message.warning(t('workbench.editors.spec.generate.linkFailed'));
      }
      void hostBridge.call('recordImportReport', { report }).catch(() => undefined);
      const summaryParts = [t('workbench.editors.spec.generate.requestsCount', { count: landed.requestsImported })];
      if (report.summary.dropped > 0) {
        summaryParts.push(`${report.summary.dropped} drop${report.summary.dropped === 1 ? '' : 's'}`);
      }
      message.success(
        t('workbench.editors.spec.generate.success', { name: trimmed, summary: summaryParts.join(' · ') }),
      );
      onGenerated?.(collectionUid);
      onCancel();
    } catch (err) {
      message.error(
        `${t('workbench.editors.spec.generate.failed')} ${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      setBusy(false);
    }
  }, [result, busy, name, content, choices, requestsApi, spec.uid, message, t, onGenerated, onCancel]);

  const counts =
    result === null || tree === null
      ? ''
      : [
          t('workbench.editors.spec.generate.requestsCount', { count: tree.requestCount }),
          ...(tree.folderCount > 0
            ? [t('workbench.editors.spec.generate.foldersCount', { count: tree.folderCount })]
            : []),
          ...(result.collectionVariables.length > 0
            ? [t('workbench.editors.spec.generate.variablesCount', { count: result.collectionVariables.length })]
            : []),
        ].join(' · ');

  return (
    <Modal
      open={open}
      title={
        <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: 0.5 }}>
          {t('workbench.editors.spec.generate.modalTitle')}
        </span>
      }
      onCancel={onCancel}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <Button onClick={onCancel} size="small" disabled={busy}>
            {t('shared.action.cancel')}
          </Button>
          <Tooltip title={canGenerate ? undefined : t('workbench.editors.spec.generate.nameRequired')}>
            <span>
              <Button
                type="primary"
                size="small"
                icon={<ImportOutlined />}
                onClick={() => void handleGenerate()}
                disabled={!canGenerate}
                loading={busy}
                data-testid="spec-generate-confirm"
              >
                {t('workbench.editors.spec.generate.action')}
              </Button>
            </span>
          </Tooltip>
        </div>
      }
      width={760}
      destroyOnHidden
      styles={{ body: { maxHeight: '65vh', overflowY: 'auto', overflowX: 'hidden', overscrollBehavior: 'none' } }}
    >
      {editorDirty && (
        <Alert
          type="info"
          showIcon
          title={t('workbench.editors.spec.generate.dirtyHint')}
          style={{ marginBottom: 12 }}
        />
      )}

      {stage?.kind === 'error' && (
        <Alert
          type="error"
          showIcon
          title={t('workbench.editors.spec.generate.parseFailed')}
          description={stage.message}
        />
      )}

      {result !== null && tree !== null && (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
            <div style={{ flex: '1 1 320px', minWidth: 0 }}>
              <div style={{ padding: '0 0 7px', borderBottom: `1px solid ${token.colorSplit}` }}>
                <Typography.Text strong style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                  {t('workbench.editors.spec.generate.field.name')}
                </Typography.Text>
                <Input
                  size="small"
                  value={name}
                  onChange={(e) => setTypedName(e.target.value)}
                  onPressEnter={() => void handleGenerate()}
                  placeholder={t('workbench.editors.spec.generate.namePlaceholder')}
                  style={{ fontSize: 12 }}
                  data-testid="spec-generate-name"
                />
              </div>
              <ChoiceRow
                label={t('workbench.editors.spec.generate.field.requestNames')}
                help={t('workbench.editors.spec.generate.field.requestNamesHelp')}
                value={choices.requestNames}
                options={[
                  { value: 'summary', label: t('workbench.editors.spec.generate.option.summary') },
                  { value: 'path', label: t('workbench.editors.spec.generate.option.path') },
                ]}
                onChange={(value) => choose('requestNames', value)}
                testid="spec-generate-request-names"
              />
              <ChoiceRow
                label={t('workbench.editors.spec.generate.field.folders')}
                help={t('workbench.editors.spec.generate.field.foldersHelp')}
                value={choices.folders}
                options={[
                  { value: 'tags', label: t('workbench.editors.spec.outline.groups.tags') },
                  { value: 'paths', label: t('workbench.editors.spec.outline.groups.paths') },
                  { value: 'none', label: t('workbench.editors.spec.generate.option.none') },
                ]}
                onChange={(value) => choose('folders', value)}
                testid="spec-generate-folders"
              />
              {/* The app's own section fold, set out so its mark starts at the labels' edge. */}
              <div style={{ margin: '0 -14px' }}>
                <SectionHeader
                  title={t('workbench.editors.spec.generate.more')}
                  expanded={moreOpen}
                  onToggle={() => setMoreOpen((prev) => !prev)}
                  testid="spec-generate-more"
                />
              </div>
              {moreOpen && (
                <>
                  <ChoiceRow
                    label={t('workbench.editors.spec.generate.field.optionalParameters')}
                    help={t('workbench.editors.spec.generate.field.optionalParametersHelp')}
                    value={choices.optionalParameters}
                    options={[
                      { value: 'off', label: t('workbench.editors.spec.generate.option.off') },
                      { value: 'on', label: t('workbench.editors.spec.generate.option.on') },
                    ]}
                    onChange={(value) => choose('optionalParameters', value)}
                    testid="spec-generate-optional-parameters"
                  />
                  <ChoiceRow
                    label={t('workbench.editors.spec.generate.field.deprecatedOperations')}
                    help={t('workbench.editors.spec.generate.field.deprecatedOperationsHelp')}
                    value={choices.deprecatedOperations}
                    options={[
                      { value: 'included', label: t('workbench.editors.spec.generate.option.included') },
                      { value: 'left-out', label: t('workbench.editors.spec.generate.option.leftOut') },
                    ]}
                    onChange={(value) => choose('deprecatedOperations', value)}
                    testid="spec-generate-deprecated-operations"
                  />
                  <ChoiceRow
                    label={t('workbench.editors.request.tab.authorization')}
                    help={t('workbench.editors.spec.generate.field.authorizationHelp')}
                    value={choices.authorization}
                    options={[
                      { value: 'inherited', label: t('workbench.editors.spec.generate.option.inherited') },
                      { value: 'each-request', label: t('workbench.editors.spec.generate.option.eachRequest') },
                    ]}
                    onChange={(value) => choose('authorization', value)}
                    testid="spec-generate-authorization"
                  />
                </>
              )}
            </div>
            <div style={{ flex: '1 1 280px', minWidth: 0 }}>
              <PlannedCollectionTreeView
                name={name}
                namePlaceholder={t('workbench.editors.spec.generate.namePlaceholder')}
                tree={tree}
                caption={t('workbench.editors.spec.generate.treeCaption')}
                counts={counts}
              />
            </div>
          </div>
          <Divider style={{ margin: '12px 0' }} />
          <ImportReportPanel report={result.report} token={token} />
        </>
      )}
    </Modal>
  );
};

export default GenerateCollectionModal;
