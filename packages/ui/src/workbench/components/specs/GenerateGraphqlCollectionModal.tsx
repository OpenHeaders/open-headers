/**
 * GenerateGraphqlCollectionModal — the GraphQL spec editor's Generate
 * Collection action (the GraphQL-client plan Phase E), the graphql
 * twin of {@link GenerateProtoCollectionModal}.
 *
 * A schema names no endpoint, so the modal asks for one (optional —
 * blank leaves every generated request a draft to fill in) and walks
 * the plan from `graphql-collection-plan.ts`: create the collection,
 * one folder per root type when both Query and Mutation hold fields,
 * one GraphqlRequest per root field with its synthesized document and
 * example variables pre-filled, then record the collection's
 * `specLink` ({specUid, sourceHash} — the root file's saved-content
 * hash, the same identity the drift judge compares against). The tree
 * beside the fields is that plan, drawn as it will land.
 * Subscription fields are named and left out; write-path failures
 * count into an honest partial toast; schema problems surface as
 * warnings while what resolved still generates.
 */

import { hashImportSource } from '@openheaders/core/import';
import type { Spec } from '@openheaders/core/types';
import { Alert, App as AntApp, Input, Typography, theme } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import PlannedCollectionTreeView from '../import/PlannedCollectionTreeView';
import { GenerateCollectionFrame, GenerateColumns, GenerateNameField } from './GenerateCollectionFrame';
import { buildGraphqlCollectionPlan, type GraphqlCollectionPlan, plannedGraphqlTree } from './graphql-collection-plan';

interface GenerateGraphqlCollectionModalProps {
  open: boolean;
  spec: Spec;
  /** Saved canonical root-file source — hashed into the specLink. */
  content: string;
  /** The editor buffer has unsaved changes — surfaces the hint that
   *  generation reads the saved document. */
  editorDirty: boolean;
  /** The opener's answer: nothing is written once it is lost. */
  mayGenerate: boolean;
  onCancel: () => void;
  onGenerated?: (collectionUid: string) => void;
}

const GenerateGraphqlCollectionModal: React.FC<GenerateGraphqlCollectionModalProps> = ({
  open,
  spec,
  content,
  editorDirty,
  mayGenerate,
  onCancel,
  onGenerated,
}) => {
  const { token } = theme.useToken();
  const { message } = AntApp.useApp();
  const t = useT();
  const requestsApi = useRequests();

  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(spec.name);
    setUrl('');
    setBusy(false);
  }, [open, spec]);

  // The plan re-derives on the endpoint so the seeds carry it; the
  // schema read is the saved root's, cheap next to the write path.
  const plan = useMemo<GraphqlCollectionPlan | null>(
    () => (open ? buildGraphqlCollectionPlan(spec, { url }) : null),
    [open, spec, url],
  );

  const tree = useMemo(() => (plan === null ? null : plannedGraphqlTree(plan)), [plan]);
  const canGenerate = plan !== null && plan.requestCount > 0 && !busy && name.trim().length > 0;

  const handleGenerate = useCallback(async () => {
    if (!mayGenerate || plan === null || plan.requestCount === 0 || busy) return;
    const trimmed = name.trim();
    if (trimmed.length === 0) return;
    setBusy(true);
    try {
      const sourceHash = await hashImportSource(content);
      // Made from a spec, not by hand: it arrives, held until trusted.
      const coll = await requestsApi.createCollection(trimmed, { arrival: true });
      if (!coll) {
        message.error(t('workbench.editors.spec.generate.failed'));
        return;
      }
      let created = 0;
      let failed = 0;
      for (const root of plan.roots) {
        let parentPath = coll.path;
        if (plan.foldered) {
          const folder = await requestsApi.createFolder(root.typeName, coll.path);
          if (folder) parentPath = folder.path;
          else failed++;
        }
        for (const request of root.requests) {
          const landed = await requestsApi.createGraphqlRequest({ name: request.name, parentPath, seed: request.seed });
          if (landed) created++;
          else failed++;
        }
      }
      const linked = await requestsApi.setCollectionSpecLink(coll.uid, { specUid: spec.uid, sourceHash });
      if (!linked) {
        message.warning(t('workbench.editors.spec.generate.linkFailed'));
      }
      if (failed > 0) {
        message.warning(t('workbench.editors.spec.generateGraphql.partial', { created, failed }));
      } else {
        message.success(
          t('workbench.editors.spec.generate.success', {
            name: trimmed,
            summary: t('workbench.editors.spec.generateGraphql.requestsCount', { count: created }),
          }),
        );
      }
      onGenerated?.(coll.uid);
      onCancel();
    } catch (err) {
      message.error(`${t('workbench.editors.spec.generate.failed')} ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  }, [mayGenerate, plan, busy, name, content, requestsApi, spec.uid, message, t, onGenerated, onCancel]);

  return (
    <GenerateCollectionFrame
      open={open}
      editorDirty={editorDirty}
      busy={busy}
      canGenerate={canGenerate}
      onCancel={onCancel}
      onGenerate={() => void handleGenerate()}
    >
      {plan !== null && plan.requestCount === 0 && (
        <Alert
          type="warning"
          showIcon
          title={t('workbench.editors.spec.generateGraphql.empty')}
          data-testid="spec-generate-graphql-empty"
        />
      )}

      {plan !== null && tree !== null && plan.requestCount > 0 && (
        <GenerateColumns
          fields={
            <>
              <GenerateNameField value={name} onChange={setName} onPressEnter={() => void handleGenerate()} />
              <div style={{ padding: '7px 0', borderBottom: `1px solid ${token.colorSplit}` }}>
                <Typography.Text strong style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                  {t('workbench.editors.spec.update.field.url')}
                </Typography.Text>
                <Input
                  size="small"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onPressEnter={() => void handleGenerate()}
                  placeholder={t('workbench.editors.spec.generateGraphql.urlPlaceholder')}
                  style={{ fontSize: 12, fontFamily: "'SF Mono', monospace" }}
                  data-testid="spec-generate-graphql-url"
                />
                <Typography.Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 4 }}>
                  {t('workbench.editors.spec.generateGraphql.urlHint')}
                </Typography.Text>
              </div>
              <Typography.Paragraph type="secondary" style={{ fontSize: 11, margin: '7px 0 0' }}>
                {t('workbench.editors.spec.generateGraphql.blurb')}
              </Typography.Paragraph>
            </>
          }
          tree={
            <PlannedCollectionTreeView
              name={name}
              namePlaceholder={t('workbench.editors.spec.generate.namePlaceholder')}
              tree={tree}
              caption={t('workbench.editors.spec.generate.treeCaption')}
              counts={[
                t('workbench.editors.spec.generateGraphql.requestsCount', { count: tree.requestCount }),
                ...(tree.folderCount > 0
                  ? [t('workbench.editors.spec.generate.foldersCount', { count: tree.folderCount })]
                  : []),
              ].join(' · ')}
            />
          }
        />
      )}

      {plan !== null && (plan.subscriptions.length > 0 || plan.problems.length > 0) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          {plan.subscriptions.length > 0 && (
            <Alert
              type="info"
              showIcon
              title={t('workbench.editors.spec.generateGraphql.subscriptionsSkipped', {
                count: plan.subscriptions.length,
                fields: plan.subscriptions.join(', '),
              })}
              data-testid="spec-generate-graphql-subscriptions"
            />
          )}
          {plan.problems.map((problem) => (
            <Alert
              key={problem}
              type="warning"
              showIcon
              title={t('workbench.editors.spec.generateGraphql.problem', { message: problem })}
            />
          ))}
        </div>
      )}
    </GenerateCollectionFrame>
  );
};

export default GenerateGraphqlCollectionModal;
