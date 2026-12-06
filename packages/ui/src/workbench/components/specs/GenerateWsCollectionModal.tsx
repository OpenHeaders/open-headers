/**
 * GenerateWsCollectionModal — the AsyncAPI spec editor's Generate
 * Collection action (the WebSocket-client plan Phase F, ratified GO;
 * the MQTT-client plan Phase E grew the per-family dispatch), the
 * asyncapi twin of {@link GenerateProtoCollectionModal}.
 *
 * Walks the plan from `ws-collection-plan.ts`: create the collection,
 * one request per censused operation for each family whose server the
 * document names — WebSocketRequests for a ws/wss server, MqttRequests
 * for an mqtt(s) server (flat landing — channel grouping has no folder
 * precedent worth minting yet) — then record the collection's
 * `specLink` ({specUid, sourceHash} — the root file's saved-content
 * hash, the same identity the drift judge compares against). The tree
 * beside the name is that plan, drawn as it will land. Write-path
 * failures count into an honest partial toast; the operations left out
 * are named on one line while what resolved still generates.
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
import { buildWsCollectionPlan, plannedWsTree, type WsCollectionPlan } from './ws-collection-plan';

interface GenerateWsCollectionModalProps {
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

const GenerateWsCollectionModal: React.FC<GenerateWsCollectionModalProps> = ({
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

  const [plan, setPlan] = useState<WsCollectionPlan | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPlan(buildWsCollectionPlan(spec));
    setName(spec.name);
    setBusy(false);
  }, [open, spec]);

  const tree = useMemo(() => (plan === null ? null : plannedWsTree(plan)), [plan]);
  const planCount = plan === null ? 0 : plan.requests.length + plan.mqttRequests.length;
  // The one reason an operation is left out of a plan; its sentence says it in words.
  const unknownChannel =
    plan === null ? [] : plan.skipped.filter((entry) => entry.reason === 'unknown-channel').map((e) => e.operation);
  const canGenerate = planCount > 0 && !busy && name.trim().length > 0;

  const handleGenerate = useCallback(async () => {
    if (!mayGenerate || plan === null || plan.requests.length + plan.mqttRequests.length === 0 || busy) return;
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
      for (const request of plan.requests) {
        const landed = await requestsApi.createWebSocketRequest({
          name: request.name,
          parentPath: coll.path,
          seed: request.seed,
        });
        if (landed) created++;
        else failed++;
      }
      for (const request of plan.mqttRequests) {
        const landed = await requestsApi.createMqttRequest({
          name: request.name,
          parentPath: coll.path,
          seed: request.seed,
        });
        if (landed) created++;
        else failed++;
      }
      const linked = await requestsApi.setCollectionSpecLink(coll.uid, { specUid: spec.uid, sourceHash });
      if (!linked) {
        message.warning(t('workbench.editors.spec.generate.linkFailed'));
      }
      // The success summary names each generated family's own count.
      const summary = [
        ...(plan.requests.length > 0
          ? [t('workbench.editors.spec.generateWs.requestsCount', { count: plan.requests.length })]
          : []),
        ...(plan.mqttRequests.length > 0
          ? [t('workbench.editors.spec.generateWs.mqttRequestsCount', { count: plan.mqttRequests.length })]
          : []),
      ].join(' · ');
      if (failed > 0) {
        message.warning(t('workbench.editors.spec.generateWs.partial', { created, failed }));
      } else {
        message.success(t('workbench.editors.spec.generate.success', { name: trimmed, summary }));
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
      {plan !== null && plan.parseError !== null && (
        <Alert
          type="warning"
          showIcon
          title={t('workbench.editors.websocket.spec.parseFailure', { message: plan.parseError })}
        />
      )}

      {plan !== null && plan.parseError === null && plan.server === null && plan.mqttServer === null && (
        <Alert
          type="warning"
          showIcon
          title={t('workbench.editors.spec.generateWs.noServer')}
          data-testid="spec-generate-ws-no-server"
        />
      )}

      {plan !== null && (plan.server !== null || plan.mqttServer !== null) && planCount === 0 && (
        <Alert
          type="warning"
          showIcon
          title={t('workbench.editors.spec.generateWs.empty')}
          data-testid="spec-generate-ws-empty"
        />
      )}

      {plan !== null && tree !== null && planCount > 0 && (
        <GenerateColumns
          fields={
            <>
              <GenerateNameField value={name} onChange={setName} onPressEnter={() => void handleGenerate()} />
              <Typography.Paragraph type="secondary" style={{ fontSize: 11, margin: '7px 0 0' }}>
                {t('workbench.editors.spec.generateWs.blurb')}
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
                ...(plan.requests.length > 0
                  ? [t('workbench.editors.spec.generateWs.requestsCount', { count: plan.requests.length })]
                  : []),
                ...(plan.mqttRequests.length > 0
                  ? [t('workbench.editors.spec.generateWs.mqttRequestsCount', { count: plan.mqttRequests.length })]
                  : []),
              ].join(' · ')}
            />
          }
        />
      )}

      {unknownChannel.length > 0 && (
        <Alert
          type="warning"
          showIcon
          title={t('workbench.editors.spec.generateWs.skippedUnknownChannel', {
            count: unknownChannel.length,
            operations: unknownChannel.join(', '),
          })}
          style={{ marginTop: 12 }}
          data-testid="spec-generate-ws-skipped"
        />
      )}
    </GenerateCollectionFrame>
  );
};

export default GenerateWsCollectionModal;
