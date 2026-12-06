/**
 * GenerateProtoCollectionModal — the Protobuf spec editor's Generate
 * Collection action (the gRPC-client plan Phase G), the proto twin of
 * {@link GenerateCollectionModal}.
 *
 * The OpenAPI flow rides the import machinery (parse → sectioned
 * landing loop → HTTP request seeds); rpcs have no such import shape,
 * so this modal walks its own plan (`proto-collection-plan.ts`):
 * create the collection, one folder per service when the spec declares
 * more than one, one GrpcRequest per rpc with the example message
 * pre-filled, then record the collection's `specLink`
 * ({specUid, sourceHash} — the root file's saved-content hash, the
 * same identity the drift judge compares against). The tree beside the
 * name is that plan, drawn as it will land. Write-path failures count
 * into an honest partial toast; unparseable files surface as warnings
 * while what resolved still generates.
 */

import { hashImportSource } from '@openheaders/core/import';
import type { Spec } from '@openheaders/core/types';
import { Alert, App as AntApp, Typography } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import PlannedCollectionTreeView from '../import/PlannedCollectionTreeView';
import { GenerateCollectionFrame, GenerateColumns, GenerateNameField } from './GenerateCollectionFrame';
import { buildProtoCollectionPlan, type ProtoCollectionPlan, plannedProtoTree } from './proto-collection-plan';

interface GenerateProtoCollectionModalProps {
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

const GenerateProtoCollectionModal: React.FC<GenerateProtoCollectionModalProps> = ({
  open,
  spec,
  content,
  editorDirty,
  mayGenerate,
  onCancel,
  onGenerated,
}) => {
  const { message } = AntApp.useApp();
  const t = useT();
  const requestsApi = useRequests();

  const [plan, setPlan] = useState<ProtoCollectionPlan | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPlan(buildProtoCollectionPlan(spec));
    setName(spec.name);
    setBusy(false);
  }, [open, spec]);

  const tree = useMemo(() => (plan === null ? null : plannedProtoTree(plan)), [plan]);
  const canGenerate = plan !== null && plan.methodCount > 0 && !busy && name.trim().length > 0;

  const handleGenerate = useCallback(async () => {
    if (!mayGenerate || plan === null || plan.methodCount === 0 || busy) return;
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
      for (const service of plan.services) {
        let parentPath = coll.path;
        if (plan.foldered) {
          const folder = await requestsApi.createFolder(service.service, coll.path);
          if (folder) parentPath = folder.path;
          else failed++;
        }
        for (const request of service.requests) {
          const landed = await requestsApi.createGrpcRequest({ name: request.name, parentPath, seed: request.seed });
          if (landed) created++;
          else failed++;
        }
      }
      const linked = await requestsApi.setCollectionSpecLink(coll.uid, { specUid: spec.uid, sourceHash });
      if (!linked) {
        message.warning(t('workbench.editors.spec.generate.linkFailed'));
      }
      if (failed > 0) {
        message.warning(t('workbench.editors.spec.generateProto.partial', { created, failed }));
      } else {
        message.success(
          t('workbench.editors.spec.generate.success', {
            name: trimmed,
            summary: t('workbench.editors.spec.generateProto.requestsCount', { count: created }),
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
      {plan !== null && plan.methodCount === 0 && (
        <Alert
          type="warning"
          showIcon
          title={t('workbench.editors.spec.generateProto.empty')}
          data-testid="spec-generate-proto-empty"
        />
      )}

      {plan !== null && tree !== null && plan.methodCount > 0 && (
        <GenerateColumns
          fields={
            <>
              <GenerateNameField value={name} onChange={setName} onPressEnter={() => void handleGenerate()} />
              <Typography.Paragraph type="secondary" style={{ fontSize: 11, margin: '7px 0 0' }}>
                {t('workbench.editors.spec.generateProto.blurb')}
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
                t('workbench.editors.spec.generateProto.requestsCount', { count: tree.requestCount }),
                ...(tree.folderCount > 0
                  ? [t('workbench.editors.spec.generate.foldersCount', { count: tree.folderCount })]
                  : []),
              ].join(' · ')}
            />
          }
        />
      )}

      {plan !== null && plan.parseFailures.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          {plan.parseFailures.map((failure) => (
            <Alert
              key={failure.path}
              type="warning"
              showIcon
              title={t('workbench.editors.grpc.spec.parseFailure', { path: failure.path, message: failure.message })}
            />
          ))}
        </div>
      )}
    </GenerateCollectionFrame>
  );
};

export default GenerateProtoCollectionModal;
