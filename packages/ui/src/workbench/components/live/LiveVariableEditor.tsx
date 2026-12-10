/**
 * LiveVariableEditor — tab body for editing one LiveVariable OR
 * creating a new one.
 *
 * An LV is a thin namespace projection: `{{live.<name>}}` →
 * `workflow.<stepId>.<captureName>`. The two surfaces users have are:
 *
 *   - **Create workflows** via the Workflows sidebar (or via the
 *     Request editor's "Use response in workflow" action). That flow
 *     creates the workflow + its steps + captures.
 *   - **Bind a capture as `{{live.X}}`** via this editor's Create mode,
 *     reachable from the Live Variables list page's "+ New live
 *     variable" button. The user picks an existing workflow + step +
 *     capture and names the binding.
 *
 * Edit mode covers: rename, rebind (different workflow / step /
 * capture), toggle `enabled`, toggle `requireFreshOnRuleBuild`, set a
 * manual override. Writes route through the sync engine's per-(field)
 * LWW oracle (sync engine §6.3). On external commit while the editor
 * is clean, the draft re-primes from the new persisted state; while
 * dirty the user's typing is preserved and LWW resolves at save time.
 *
 * Refresh runs the variable's workflow and an override is written at
 * once, outside Save: each is drawn only for who may, by the answers the
 * tab's opener hands in. An override in force is read by anyone.
 */

import { EyeInvisibleOutlined, EyeOutlined, ReloadOutlined } from '@ant-design/icons';
import { useEnvironments } from '@openheaders/ui/shared/hooks/readers/useEnvironments';
import { useLiveWorkflowCache } from '@openheaders/ui/shared/hooks/readers/useLiveCache';
import { useLiveVariables } from '@openheaders/ui/shared/hooks/readers/useLiveVariables';
import { useLiveWorkflows } from '@openheaders/ui/shared/hooks/readers/useLiveWorkflows';
import { capturingStepsOf } from '@openheaders/core/live';
import { LIVE_VARIABLE_ENTITY_TYPE } from '@openheaders/core/sync';
import { EntityScopeProvider, LIVE_VARIABLE_FIELD, useSetActiveFieldFocus } from '@openheaders/ui/shared/awareness';
import { readFieldPath } from '@openheaders/ui/shared/awareness/field-path';
import { EntityConflictBanner, EntityConflictDialog } from '@openheaders/ui/shared/conflicts';
import { handedItemOf, useEditorShell, useReprime } from '@openheaders/ui/shared/editor-shell';
import type { LiveVariable } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { App, Button, Input, InputNumber, Select, Tag, Typography, theme } from 'antd';
import type React from 'react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { type EditDraft, editDraftFromVariable, fingerprintEdit } from './live-variable-drafts';
import LiveVariableCreateMode, { type CreateProps } from './LiveVariableCreateMode';
import LiveVariableToggles from './LiveVariableToggles';
import { RunUnavailableInfo, workflowRunsHere } from './run-availability';
import { useLiveVariableConflictResolution } from './use-live-variable-conflict-resolution';
import EditorHeader from '../shell/EditorHeader';
import { FieldRow, LIVE_ROW_GAP, LIVE_ROW_LABEL_WIDTH, Section } from './layout';
import {
  classifyRun,
  describeRefreshPolicy,
  formatRelativeMs,
  pickActiveRun,
  readCapture,
  statusColor,
} from './live-display';

const { Text, Title } = Typography;

interface EditProps {
  mode: 'edit';
  variableUid: string;
  /** Refresh, which runs the variable's workflow, is drawn only for who may run one. */
  mayRefresh: boolean;
  /** An override is set, applied and cleared only by who may write one; anyone reads the one in force. */
  mayOverride: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveRef?: (save: () => void) => void;
  /** For the "Open workflow" link. */
  openWorkflowTab?: (uid: string, name: string) => void;
}

type Props = CreateProps | EditProps;

// ── Unified component ───────────────────────────────────────────────

const LiveVariableEditor: React.FC<Props> = (props) => {
  if (props.mode === 'edit') return <EditMode {...props} />;
  return <LiveVariableCreateMode {...props} />;
};

export default LiveVariableEditor;

// ── Edit mode ───────────────────────────────────────────────────────

const EditMode: React.FC<EditProps> = ({
  variableUid,
  mayRefresh,
  mayOverride,
  onDirtyChange,
  registerSaveRef,
  openWorkflowTab,
}) => {
  const { token } = theme.useToken();
  const { message } = App.useApp();
  const t = useT();
  const { variables, updateVariable, setOverride } = useLiveVariables();
  const { workflows, refreshNow } = useLiveWorkflows();
  const { activeEnvironmentId } = useEnvironments();

  const lv = useMemo(() => variables.find((v) => v.uid === variableUid) ?? null, [variables, variableUid]);
  const workflow = useMemo(
    () => (lv ? (workflows.find((w) => w.uid === lv.workflowUid) ?? null) : null),
    [workflows, lv],
  );
  const { runs } = useLiveWorkflowCache(lv?.workflowUid);

  const [draft, setDraft] = useState<EditDraft | null>(() => (lv ? editDraftFromVariable(lv) : null));

  const [revealValue, setRevealValue] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const formFingerprint = useMemo(() => (draft ? fingerprintEdit(draft) : ''), [draft]);

  // Conflict baseline must advance synchronously inside the populate
  // sequence — captured by `onPrimed`, called via a ref so the
  // tracker hook can be declared after `reprime` (its `isDirty` is the
  // tracker's input).
  const setBaselineRef = useRef<(e: LiveVariable) => void>(() => undefined);
  // Snapshot of the canonical entity at the most recent re-prime — feeds
  // the merge-editor preview's Show Base layouts via `baseText`.
  const baselineLiveVariableRef = useRef<LiveVariable | null>(null);

  const reprime = useReprime<LiveVariable>({
    liveEntity: lv,
    scope: { entityType: LIVE_VARIABLE_ENTITY_TYPE, entityId: lv?.uid ?? null },
    enabled: lv != null,
    formFingerprint,
    signature: (e) => fingerprintEdit(editDraftFromVariable(e)),
    populate: (e) => setDraft(editDraftFromVariable(e)),
    onPrimed: (e) => {
      setBaselineRef.current(e);
      baselineLiveVariableRef.current = e;
    },
    handed: handedItemOf(LIVE_VARIABLE_ENTITY_TYPE),
  });
  const isDirty = reprime.isDirty;

  const {
    allConflicts,
    clearDismissed,
    isConflictDialogOpen,
    setConflictDialogOpen,
    handleKeepAllMine,
    handleUseAllSaved,
    handleResolveText,
    savedText,
    baseText,
    mineText,
  } = useLiveVariableConflictResolution({
    liveVariable: lv,
    draft,
    setDraft,
    isDirty,
    setBaselineRef,
    baselineLiveVariableRef,
  });

  // Per-field focus path. Live editors don't use antd Form, so focus
  // mapping rides `data-field-path` attributes on FieldRow wrappers;
  // a focus-capture ancestor walk reads the path off the focused
  // element and routes it through `useSetActiveFieldFocus` — the same
  // central context the workspace-level publisher reads. Same pattern
  // RequestEditor uses.
  const setActiveFieldFocus = useSetActiveFieldFocus();
  const handleFocusCapture = useCallback(
    (e: React.FocusEvent<HTMLDivElement>) => {
      if (!lv) return;
      const path = readFieldPath(e.target);
      if (!path) return;
      setActiveFieldFocus({ entityType: LIVE_VARIABLE_ENTITY_TYPE, entityId: lv.uid, path });
    },
    [lv, setActiveFieldFocus],
  );
  const handleBlurCapture = useCallback(
    (e: React.FocusEvent<HTMLDivElement>) => {
      const next = e.relatedTarget as HTMLElement | null;
      if (next && e.currentTarget.contains(next)) return;
      setActiveFieldFocus(null);
    },
    [setActiveFieldFocus],
  );

  const handleSave = useCallback(async () => {
    if (!lv || !draft) return;
    const result = await updateVariable(lv.uid, {
      name: draft.name,
      description: draft.description.trim() ? draft.description : undefined,
      enabled: draft.enabled,
      requireFreshOnRuleBuild: draft.requireFreshOnRuleBuild,
      workflowUid: draft.workflowUid,
      stepId: draft.stepId,
      captureName: draft.captureName,
    });
    if (result.success) {
      // Dirty derives from form-vs-canonical equality; broadcast echo
      // brings live in line with form, useReprime auto-rebase clears.
      clearDismissed();
      return;
    }
    if (result.reason === 'not-found') {
      message.error(t('workbench.editors.live.variable.deletedElsewhere'));
      return;
    }
    message.error(t('workbench.editors.live.variable.saveFailed'));
  }, [lv, draft, updateVariable, message, clearDismissed, t]);

  const handleSaveSync = useCallback(() => void handleSave(), [handleSave]);

  const shell = useEditorShell({
    entityType: LIVE_VARIABLE_ENTITY_TYPE,
    entityId: lv?.uid ?? null,
    isDirty,
    onSave: handleSaveSync,
    onDirtyChange,
    registerSaveRef,
  });

  const handleRefreshNow = useCallback(async () => {
    if (!lv || !mayRefresh) return;
    setRefreshing(true);
    const resp = await refreshNow(lv.workflowUid, activeEnvironmentId);
    setRefreshing(false);
    // A run the person stopped neither passed nor failed: no toast.
    if (resp.success) {
      message.success(t('workbench.editors.live.variable.refreshed'));
    } else if ('error' in resp) {
      message.error(t('workbench.editors.live.variable.refreshFailed', { error: resp.error ?? 'unknown error' }));
    }
  }, [lv, mayRefresh, refreshNow, activeEnvironmentId, message, t]);

  const handleSetOverride = useCallback(
    async (override: { value: string; until: number | null } | null) => {
      if (!lv || !mayOverride) return;
      const payload = override ? { value: override.value, until: override.until ?? undefined } : null;
      const resp = await setOverride(lv.uid, payload);
      if (!resp.success) {
        message.error(t('workbench.editors.live.variable.overrideSaveFailed'));
        return;
      }
      message.success(
        override
          ? t('workbench.editors.live.variable.overrideApplied')
          : t('workbench.editors.live.variable.overrideCleared'),
      );
    },
    [lv, mayOverride, setOverride, message, t],
  );

  if (!lv) {
    return (
      <div style={{ padding: 24, background: token.colorBgContainer }}>
        <Text type="secondary">{t('workbench.editors.live.variable.sourceNotFound')}</Text>
      </div>
    );
  }
  if (!draft) return null;

  const selectedWorkflow = workflows.find((w) => w.uid === draft.workflowUid) ?? null;
  const selectedSteps = selectedWorkflow ? capturingStepsOf(selectedWorkflow) : [];
  const selectedStep = selectedSteps.find((s) => s.id === draft.stepId) ?? null;
  const selectedCaptures = selectedStep?.captures ?? [];

  const run = pickActiveRun(runs, activeEnvironmentId ?? null);
  const liveValue = run ? readCapture(run, lv.stepId, lv.captureName) : null;
  const level = classifyRun(run);

  const editHeaderTitle = (
    <>
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: '50%',
          background: statusColor(level),
          display: 'inline-block',
        }}
      />
      <Title level={5} style={{ margin: 0, fontFamily: "'SF Mono', monospace" }}>
        {`{{live.${lv.name}}}`}
      </Title>
      <Tag color="purple" style={{ marginInlineEnd: 0 }}>
        {t('workbench.editors.live.variable.liveTag')}
      </Tag>
      {!draft.enabled && <Tag style={{ marginInlineEnd: 0 }}>{t('workbench.editors.live.variable.disabledTag')}</Tag>}
      {lv.manualOverride && (
        <Tag color="orange" style={{ marginInlineEnd: 0 }}>
          {t('workbench.editors.live.variable.overrideTag')}
        </Tag>
      )}
    </>
  );

  const runsHere = workflowRunsHere();
  const editHeaderActions = mayRefresh && (
    <>
      <Button
        size="small"
        icon={<ReloadOutlined spin={refreshing} />}
        disabled={!runsHere}
        onClick={() => void handleRefreshNow()}
      >
        {t('workbench.editors.live.variable.refresh')}
      </Button>
      {!runsHere && <RunUnavailableInfo />}
    </>
  );

  return (
    <EntityScopeProvider shell={shell.scopeProps}>
      <div
        style={{ display: 'flex', flexDirection: 'column', background: token.colorBgContainer, height: '100%' }}
        onFocusCapture={handleFocusCapture}
        onBlurCapture={handleBlurCapture}
      >
        <EditorHeader title={editHeaderTitle} actions={editHeaderActions} shell={shell.headerProps} />
        <EntityConflictBanner
          count={allConflicts.size}
          onReview={() => setConflictDialogOpen(true)}
          onKeepAllMine={handleKeepAllMine}
          onUseAllSaved={handleUseAllSaved}
        />
      <div style={{ flex: 1, overflow: 'auto', overscrollBehavior: 'none', padding: '16px 20px' }}>
        <div style={{ maxWidth: 720, margin: '0 auto' }}>
          {/* Current value — single compact row */}
          <div
            style={{
              display: 'flex',
              gap: 10,
              padding: '6px 10px',
              background: token.colorFillAlter,
              borderRadius: 4,
              marginBottom: 14,
              alignItems: 'center',
              flexWrap: 'wrap',
              fontSize: 11,
            }}
          >
            <Text type="secondary" style={{ fontSize: 11 }}>
              {t('workbench.editors.live.variable.valueLabel')}
            </Text>
            <Text
              style={{
                fontFamily: "'SF Mono', monospace",
                fontSize: 12,
                wordBreak: 'break-all',
                maxWidth: 320,
              }}
            >
              {liveValue === null ? (
                <Text type="secondary">{t('workbench.editors.live.variable.neverRefreshed')}</Text>
              ) : revealValue ? (
                liveValue
              ) : (
                '••••••••'
              )}
            </Text>
            {liveValue !== null && (
              <Button
                size="small"
                type="text"
                icon={revealValue ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                onClick={() => setRevealValue((r) => !r)}
              />
            )}
            <div style={{ flex: 1 }} />
            <Text type="secondary" style={{ fontSize: 11 }}>
              {t('workbench.editors.live.schedule.last', { when: run ? formatRelativeMs(run.extractedAt) : 'never' })}
            </Text>
            <Text type="secondary" style={{ fontSize: 11 }}>
              ·{' '}
              {t('workbench.editors.live.schedule.expires', {
                when: run?.expiresAt ? formatRelativeMs(run.expiresAt) : '—',
              })}
            </Text>
            {run?.lastErrorMessage && (
              <Text type="danger" style={{ fontSize: 11 }}>
                · {run.lastErrorMessage}
                {run.lastErrorStepId ? ` (${run.lastErrorStepId})` : ''}
              </Text>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <FieldRow
              label={t('workbench.editors.live.variable.nameLabel')}
              fieldPath={LIVE_VARIABLE_FIELD.name}
              hint={t('workbench.editors.live.variable.nameHint')}
            >
              <Input size="small" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </FieldRow>

            <FieldRow
              label={t('workbench.editors.live.variable.descriptionLabel')}
              center={false}
              fieldPath={LIVE_VARIABLE_FIELD.description}
            >
              <Input.TextArea
                size="small"
                autoSize={{ minRows: 1, maxRows: 3 }}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </FieldRow>

            <Section
              title={
                <>
                  <span style={{ flex: 1 }}>{t('workbench.editors.live.variable.bindingSection')}</span>
                  {workflow && (
                    <>
                      <Text type="secondary" style={{ fontSize: 10, textTransform: 'none', letterSpacing: 0 }}>
                        {describeRefreshPolicy(workflow.refresh, t)}
                      </Text>
                      {openWorkflowTab && (
                        <Button
                          size="small"
                          type="link"
                          style={{ padding: 0, fontSize: 11, height: 'auto' }}
                          onClick={() => openWorkflowTab(workflow.uid, workflow.name)}
                        >
                          {t('workbench.editors.live.variable.openFlow')}
                        </Button>
                      )}
                    </>
                  )}
                </>
              }
            >
              <FieldRow
                label={t('workbench.editors.live.variable.workflowLabel')}
                fieldPath={LIVE_VARIABLE_FIELD.workflowUid}
              >
                <Select
                  size="small"
                  style={{ width: '100%' }}
                  value={draft.workflowUid || undefined}
                  onChange={(workflowUid) => setDraft({ ...draft, workflowUid, stepId: '', captureName: '' })}
                  options={workflows.map((w) => ({ value: w.uid, label: w.name }))}
                  placeholder={t('workbench.editors.live.variable.selectWorkflow')}
                />
              </FieldRow>
              <FieldRow label={t('workbench.editors.live.variable.stepLabel')} fieldPath={LIVE_VARIABLE_FIELD.stepId}>
                <Select
                  size="small"
                  style={{ width: '100%' }}
                  value={draft.stepId || undefined}
                  onChange={(stepId) => setDraft({ ...draft, stepId, captureName: '' })}
                  options={selectedSteps.map((s) => ({
                    value: s.id,
                    label: t('workbench.editors.live.variable.stepOption', { id: s.id, count: s.captures.length }),
                  }))}
                  placeholder={t('workbench.editors.live.variable.selectStep')}
                  disabled={!selectedWorkflow}
                />
              </FieldRow>
              <FieldRow
                label={t('workbench.editors.live.variable.captureLabel')}
                fieldPath={LIVE_VARIABLE_FIELD.captureName}
              >
                <Select
                  size="small"
                  style={{ width: '100%' }}
                  value={draft.captureName || undefined}
                  onChange={(captureName) => setDraft({ ...draft, captureName })}
                  options={selectedCaptures.map((c) => ({
                    value: c.name,
                    label: `${c.name} — ${c.extractor.kind}`,
                  }))}
                  placeholder={t('workbench.editors.live.variable.selectCapture')}
                  disabled={!selectedStep}
                />
              </FieldRow>
            </Section>

            {(mayOverride || draft.manualOverride) && (
              <Section title={t('workbench.editors.live.variable.overrideSection')}>
                {draft.manualOverride ? (
                  <>
                    <FieldRow
                      label={t('workbench.editors.live.variable.valueLabel')}
                      fieldPath={LIVE_VARIABLE_FIELD.manualOverrideValue}
                    >
                      <Input
                        size="small"
                        disabled={!mayOverride}
                        value={draft.manualOverride.value}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            manualOverride: { ...draft.manualOverride!, value: e.target.value },
                          })
                        }
                        placeholder={t('workbench.editors.live.variable.overrideValuePlaceholder')}
                      />
                    </FieldRow>
                    <FieldRow
                      label={t('workbench.editors.live.variable.overrideExpiresLabel')}
                      fieldPath={LIVE_VARIABLE_FIELD.manualOverrideUntil}
                      hint={t('workbench.editors.live.variable.overrideExpiresHint')}
                    >
                      <InputNumber
                        size="small"
                        style={{ width: 220 }}
                        disabled={!mayOverride}
                        value={draft.manualOverride.until ?? null}
                        onChange={(until) =>
                          setDraft({
                            ...draft,
                            manualOverride: {
                              ...draft.manualOverride!,
                              until: typeof until === 'number' ? until : null,
                            },
                          })
                        }
                      />
                    </FieldRow>
                    {mayOverride && (
                      <div style={{ paddingLeft: LIVE_ROW_LABEL_WIDTH + LIVE_ROW_GAP, display: 'flex', gap: 8 }}>
                        <Button size="small" onClick={() => void handleSetOverride(draft.manualOverride)}>
                          {t('workbench.editors.live.variable.applyOverride')}
                        </Button>
                        <Button
                          size="small"
                          danger
                          onClick={() => {
                            setDraft({ ...draft, manualOverride: null });
                            void handleSetOverride(null);
                          }}
                        >
                          {t('workbench.editors.live.variable.clearOverride')}
                        </Button>
                        <Text type="secondary" style={{ fontSize: 11, alignSelf: 'center' }}>
                          {t('workbench.editors.live.variable.overrideNote')}
                        </Text>
                      </div>
                    )}
                  </>
                ) : (
                  <div style={{ paddingLeft: LIVE_ROW_LABEL_WIDTH + LIVE_ROW_GAP }}>
                    <Button
                      size="small"
                      onClick={() => setDraft({ ...draft, manualOverride: { value: '', until: null } })}
                    >
                      {t('workbench.editors.live.variable.setOverride')}
                    </Button>
                  </div>
                )}
              </Section>
            )}

            <LiveVariableToggles
              enabled={draft.enabled}
              requireFreshOnRuleBuild={draft.requireFreshOnRuleBuild}
              onChangeEnabled={(enabled) => setDraft({ ...draft, enabled })}
              onChangeRequireFresh={(requireFreshOnRuleBuild) => setDraft({ ...draft, requireFreshOnRuleBuild })}
            />
          </div>
        </div>
      </div>
        <EntityConflictDialog
          open={isConflictDialogOpen}
          savedText={savedText}
          mineText={mineText}
          baseText={baseText}
          language="json"
          onResolveText={handleResolveText}
          onClose={() => setConflictDialogOpen(false)}
        />
    </div>
    </EntityScopeProvider>
  );
};
