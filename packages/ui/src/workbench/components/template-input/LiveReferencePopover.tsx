/**
 * LiveReferencePopover — the popover a `{{live.…}}` token opens on
 * hover. A live value is made by a workflow's run, never typed into a
 * scope, so the card is not the variable popover's value-and-save: it
 * names what fills the reference, says in one sentence where that
 * stands, and offers the one act that moves it — run the workflow, or
 * create one where none fills the name.
 *
 * A value is typed over the workflow's only on a deliberate "Override…";
 * an override says so and is cleared here. Both are the person's only
 * where they may override (`useVariableOffers`): elsewhere an override
 * is shown as any value is, masked, with nothing to type or clear. The
 * run and the create are the person's by the same answers: who may not
 * run a workflow reads the value and the line, with no Run.
 *
 * Mounted by `VariablePopoverHost` for a reference of the `live`
 * namespace, so the hover grace and the dismissal are the variable
 * popover's.
 */

import {
  CaretRightOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  LoadingOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import { ShortcutHintTitle } from '@openheaders/ui/components/ShortcutKbd';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useUiTheme } from '@openheaders/ui/context/ui-theme';
import { useSaveShortcut } from '@openheaders/ui/shared/hooks/dom/useSaveShortcut';
import { useVariableMutator } from '@openheaders/ui/shared/hooks/mutators/useVariableMutator';
import { useLiveWorkflows } from '@openheaders/ui/shared/hooks/readers/useLiveWorkflows';
import { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
import { useLiveReference } from '@openheaders/ui/shared/hooks/variables/useLiveReference';
import { InfoPopoverContainerProvider } from '@openheaders/ui/shared/info-popover';
import { usePopoverPlacement } from '@openheaders/ui/shared/popover';
import { App, Button, Tooltip, theme } from 'antd';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { useWorkflowOpeners } from '../../hooks/WorkflowOpenersContext';
import { useVariableOffers } from '../../offers/VariableOffersContext';
import { LiveFilledBy } from '../live/LiveFilledBy';
import { canRunWorkflowHere, RunUnavailableInfo, workflowRunsHere } from '../live/run-availability';
import { useRunByHand } from '../live/use-run-by-hand';
import { liveReferenceFace } from '../live/live-reference-face';
import TemplateInput from './TemplateInput';
import { surfaceResult } from './variable-popover-save';

export interface LiveReferencePopoverProps {
  anchorEl: HTMLElement;
  /** The text between the braces, e.g. `live.accessToken`. */
  reference: string;
  /** The reference's name, without its namespace. */
  name: string;
  onClose: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: (e: React.MouseEvent) => void;
  /** Host-controlled visibility for the open/close transition. */
  visible?: boolean;
}

const POPOVER_WIDTH = 380;
const MASK = '••••••••';
/** Above the popover's own layer, so a tooltip of its buttons is not drawn behind it. */
const ABOVE_POPOVER = 1090;
/** An (i) inside the card opens in the card's own layer, for the same reason. */
const withinThePopover = (trigger: HTMLElement) => trigger.closest<HTMLElement>('[data-variable-popover-root]');

const LiveReferencePopover: React.FC<LiveReferencePopoverProps> = ({
  anchorEl,
  reference,
  name,
  onClose,
  onMouseEnter,
  onMouseLeave,
  visible = true,
}) => {
  const { token } = theme.useToken();
  const { saveAccent } = useUiTheme();
  const { message } = App.useApp();
  const t = useT();
  const { state, activeEnvironmentId, activeEnvironmentName, isReady } = useLiveReference(name);
  const { refreshNow } = useLiveWorkflows();
  const { activeWorkspaceId } = useRules();
  const mutator = useVariableMutator();
  const openers = useWorkflowOpeners();
  const {
    liveOverride: mayOverride,
    liveRun: mayRun,
    liveCreateWorkflow: mayCreateWorkflow,
  } = useVariableOffers();
  const { position, popoverRef, measured } = usePopoverPlacement(anchorEl, POPOVER_WIDTH);
  const { saveLabel, handleSaveRef } = useSaveShortcut(true, () => anchorEl);

  const variable = state.kind === 'no-variable' ? null : state.variable;
  const workflow = state.kind === 'no-variable' ? null : state.workflow;
  const runByHand = useRunByHand(activeWorkspaceId, workflow?.uid ?? '', activeEnvironmentId, 'any');
  const running = runByHand.pressed || runByHand.stoppableRunId !== null;

  const [revealed, setRevealed] = useState(false);
  const [overriding, setOverriding] = useState(false);
  // `null` until the person types: the field then shows the override as it is kept.
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLDivElement | null>(null);

  const overridden = state.kind === 'value' && state.overridden;
  const editing = mayOverride && (overridden || overriding);
  // The card's two links, each the person's only where the override is theirs to write.
  const offersClear = mayOverride && overridden;
  const offersOverride = mayOverride && state.kind === 'value' && !overridden && !overriding;
  const fieldValue = draft ?? (overridden ? state.value : '');
  const canSave = editing && draft !== null && variable !== null && !saving;

  useEffect(() => {
    if (overriding) inputRef.current?.focus();
  }, [overriding]);

  const writeOverride = async (value: string | null) => {
    if (variable === null) return;
    setSaving(true);
    try {
      const result = await mutator.setLiveOverride(variable.uid, value === null ? null : { value });
      surfaceResult(result, message, onClose, t);
    } finally {
      setSaving(false);
    }
  };
  handleSaveRef.current = canSave ? () => void writeOverride(fieldValue) : null;

  const run = async () => {
    if (workflow === null || !mayRun) return;
    const answer = await runByHand.press((runId) => refreshNow(workflow.uid, activeEnvironmentId, runId));
    // The card's line names the step that failed; the reason is said here, as the variable's editor says it.
    if (!answer.success && 'error' in answer) {
      message.error(t('workbench.editors.live.variable.refreshFailed', { error: answer.error ?? 'unknown error' }));
    }
  };

  const face = liveReferenceFace(state, activeEnvironmentName, t);
  // The face's one act, where it is the person's: the road to a new workflow, or the workflow's run.
  const offersAct = face.act === 'create' ? mayCreateWorkflow : face.act !== null && mayRun;
  const lineColor =
    face.tone === 'error' ? token.colorError : face.tone === 'warning' ? token.colorWarning : token.colorTextSecondary;
  const runsHere = workflowRunsHere();
  const runnable = workflow !== null && canRunWorkflowHere(workflow);

  return (
    <div
      ref={popoverRef as React.RefCallback<HTMLDivElement>}
      role="dialog"
      data-variable-popover-root=""
      data-testid="oh-live-reference-popover"
      data-state={isReady ? state.kind : 'loading'}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{
        position: 'fixed',
        top: position.top,
        left: position.left,
        width: POPOVER_WIDTH,
        zIndex: 1080,
        background: token.colorBgElevated,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: token.borderRadiusLG,
        boxShadow: token.boxShadowSecondary,
        padding: 12,
        opacity: measured && visible ? 1 : 0,
        pointerEvents: measured ? undefined : 'none',
        transform: measured && visible ? 'scale(1)' : 'scale(0.96)',
        transformOrigin: `${position.side === 'above' ? 'bottom' : 'top'} left`,
        transition: 'opacity 120ms ease-out, transform 120ms ease-out',
      }}
    >
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          padding: '2px 8px',
          borderRadius: 4,
          background: token.colorPrimaryBg,
          color: token.colorPrimary,
          border: `1px solid ${token.colorPrimaryBorder}`,
          fontFamily: token.fontFamilyCode,
          fontSize: 12,
          maxWidth: 340,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {`{{${reference.trim()}}}`}
      </span>

      {isReady && (
        <>
          {editing ? (
            <TemplateInput
              ref={inputRef}
              value={fieldValue}
              onChange={setDraft}
              multiline
              maxRows={8}
              resizable
              allowClear
              disableSuggestions
              placeholder={t('shared.templateInput.enterValue')}
              data-testid="oh-live-reference-override-input"
              style={{ width: '100%', marginTop: 8, fontFamily: token.fontFamilyCode, fontSize: 12 }}
            />
          ) : (
            state.kind === 'value' && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  marginTop: 8,
                  padding: '4px 4px 4px 11px',
                  borderRadius: token.borderRadius,
                  background: token.colorFillTertiary,
                }}
              >
                <span
                  data-testid="oh-live-reference-value"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    maxHeight: 120,
                    overflow: 'auto',
                    wordBreak: 'break-all',
                    fontFamily: token.fontFamilyCode,
                    fontSize: 12,
                    lineHeight: '22px',
                  }}
                >
                  {revealed ? state.value : MASK}
                </span>
                <Tooltip
                  title={t(revealed ? 'shared.templateInput.hideValue' : 'shared.templateInput.showValue')}
                  zIndex={ABOVE_POPOVER}
                >
                  <Button
                    size="small"
                    type="text"
                    data-testid="oh-live-reference-reveal"
                    icon={revealed ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                    onClick={() => setRevealed((shown) => !shown)}
                  />
                </Tooltip>
              </div>
            )
          )}

          {workflow !== null && variable !== null && (
            <LiveFilledBy
              workflow={workflow}
              stepId={variable.stepId}
              onOpened={onClose}
              style={{ display: 'flex', marginTop: 8 }}
            />
          )}

          <div
            data-testid="oh-live-reference-line"
            style={{ marginTop: 6, fontSize: 11, color: running ? token.colorTextSecondary : lineColor }}
          >
            {running ? (
              t('shared.templateInput.live.running')
            ) : (
              <>
                {state.kind === 'value' && state.needsRerun && (
                  <span style={{ color: token.colorError }}>{t('shared.templateInput.needsRerunBadge')} · </span>
                )}
                {state.kind === 'value' && state.expired && !state.needsRerun && (
                  <span style={{ color: token.colorWarning }}>{t('shared.templateInput.staleBadge')} · </span>
                )}
                {face.line}
              </>
            )}
          </div>

          {(editing || offersAct || offersOverride || offersClear) && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginTop: 10,
                gap: 8,
                minHeight: 24,
              }}
            >
              <span>
                {offersClear ? (
                  <Button
                    size="small"
                    type="link"
                    data-testid="oh-live-reference-clear-override"
                    disabled={saving}
                    onClick={() => void writeOverride(null)}
                    style={{ padding: 0, fontSize: 11, height: 'auto' }}
                  >
                    {t('shared.templateInput.live.clearOverride')}
                  </Button>
                ) : (
                  offersOverride && (
                    <Button
                      size="small"
                      type="link"
                      data-testid="oh-live-reference-override"
                      onClick={() => setOverriding(true)}
                      style={{ padding: 0, fontSize: 11, height: 'auto' }}
                    >
                      {t('shared.templateInput.live.override')}
                    </Button>
                  )
                )}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {editing ? (
                  <Tooltip
                    title={<ShortcutHintTitle label={saveLabel}>{t('shared.action.save')}</ShortcutHintTitle>}
                    placement="bottomRight"
                    zIndex={ABOVE_POPOVER}
                  >
                    <Button
                      size="small"
                      type="primary"
                      data-testid="oh-live-reference-save"
                      icon={<SaveOutlined />}
                      loading={saving}
                      disabled={!canSave}
                      onClick={() => void writeOverride(fieldValue)}
                      style={{ fontSize: 11, ...(canSave ? { background: saveAccent, borderColor: saveAccent } : {}) }}
                    >
                      {t('shared.action.save')}
                    </Button>
                  </Tooltip>
                ) : !offersAct ? null : face.act === 'create' ? (
                  openers !== null && (
                    <Button
                      size="small"
                      data-testid="oh-live-reference-create"
                      icon={<PlusOutlined />}
                      onClick={() => {
                        openers.create();
                        onClose();
                      }}
                      style={{ fontSize: 11 }}
                    >
                      {t('workbench.shell.empty.createWorkflow')}
                    </Button>
                  )
                ) : (
                  face.act !== null && (
                    <>
                      <Button
                        size="small"
                        type={face.actIsPrimary ? 'primary' : 'default'}
                        data-testid="oh-live-reference-run"
                        icon={
                          running ? <LoadingOutlined /> : face.actIsPrimary ? <CaretRightOutlined /> : <ReloadOutlined />
                        }
                        disabled={!runnable || running}
                        onClick={() => void run()}
                        style={{ fontSize: 11 }}
                      >
                        {t(
                          face.act === 'run'
                            ? 'workbench.editors.live.workflow.run'
                            : 'shared.templateInput.live.runAgain',
                        )}
                      </Button>
                      {!runsHere && (
                        <InfoPopoverContainerProvider resolver={withinThePopover}>
                          <RunUnavailableInfo />
                        </InfoPopoverContainerProvider>
                      )}
                    </>
                  )
                )}
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default LiveReferencePopover;
