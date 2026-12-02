/**
 * A call step's own fields: its Request card (the workflows redesign,
 * Step panel) — the saved request it sends, and whether the request's
 * scripts run — and the Captures card of its response.
 *
 * Each capture carries an exposure line — the switch that makes it a
 * `{{live.<name>}}`.
 */

import type { DraftCallStep, StructuralError } from '@openheaders/core/live';
import { newDraftCapture } from '@openheaders/core/live';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { LIVE_WORKFLOW_FIELD } from '@openheaders/ui/shared/awareness/live-paths';
import { InfoTrigger } from '@openheaders/ui/shared/info-popover';
import { noteFeatureUsed } from '@openheaders/ui/shared/product-telemetry';
import { Button, Checkbox, Select, Tooltip, theme } from 'antd';
import type React from 'react';
import CaptureExposure from './CaptureExposure';
import StepCapturesEditor from './StepCapturesEditor';
import WorkflowCard, { CardField } from './WorkflowCard';
import { workflowSectionInfo } from './workflow-section-info';
import { buildRequestPickerOptions, type StepRequestChoice } from './workflow-step-request-options';

interface RequestCardProps {
  step: DraftCallStep;
  index: number;
  onChange: (next: DraftCallStep) => void;
  /** Requests the step's Request picker can choose from. */
  availableRequests: StepRequestChoice[];
  /** The step's backing request was deleted out from under it. */
  requestError: StructuralError | undefined;
  /** Opens the request's own tab — absent where the step names no request the workspace holds. */
  onOpenRequest?: () => void;
}

export const CallRequestCard: React.FC<RequestCardProps> = ({
  step,
  index,
  onChange,
  availableRequests,
  requestError,
  onOpenRequest,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const scriptsLabel = t('workbench.editors.live.step.sessionScriptsLabel');
  const picked = availableRequests.find((each) => each.uid === step.requestUid);

  // Off deletes the field rather than persisting `false` — absent is
  // the canonical "no scripts" state (schema default, cleaner YAML).
  const setRunScripts = (on: boolean) => {
    // Step scripts ship default-off, so switching them on is the
    // feature's first meaningful use (S17 product telemetry).
    if (on) noteFeatureUsed('workflow-scripts');
    const next = { ...step };
    if (on) {
      next.runScripts = true;
    } else {
      delete next.runScripts;
    }
    onChange(next);
  };

  return (
    <WorkflowCard
      testId={`wf-step-${index}-request`}
      title={t('workbench.editors.live.request.title')}
      info={workflowSectionInfo(t, 'request')}
      fold={{
        id: 'request',
        error: requestError !== undefined,
        summary:
          picked !== undefined ? `${picked.method} ${picked.name}` : t('workbench.editors.live.step.selectRequest'),
      }}
      extra={
        // It edits nothing, so it is told by its own `disabled`, never a read-only form's.
        <Button
          type="link"
          data-testid={`wf-step-${index}-open-request`}
          disabled={onOpenRequest === undefined}
          onClick={onOpenRequest}
        >
          {t('workbench.editors.live.request.open')}
        </Button>
      }
    >
      <div className="oh-wf-fields">
        {/* Request picker. Option label is a structured breadcrumb:
         *
         *    [📂] <Collection>  ›  [📁] <Folder>  ›  [METHOD] <Request>
         *
         *  Method is colored via the shared `METHOD_COLORS` so it matches
         *  the sidebar + tab-bar method tags. Search filters on the full
         *  text breadcrumb via `filterOption` against the option `title`. */}
        <CardField label={t('workbench.editors.live.request.saved')}>
          <span data-field-path={LIVE_WORKFLOW_FIELD.step(index, 'requestUid')} style={{ display: 'contents' }}>
            <Tooltip open={requestError ? undefined : false} title={requestError?.message}>
              <Select
                showSearch
                status={requestError ? 'error' : undefined}
                filterOption={(input, option) => {
                  if (!option) return true;
                  const haystack = String(option.title ?? '').toLowerCase();
                  return haystack.includes(input.toLowerCase());
                }}
                placeholder={t('workbench.editors.live.step.selectRequest')}
                aria-label={t('workbench.editors.live.request.saved')}
                value={step.requestUid || undefined}
                onChange={(uid) => onChange({ ...step, requestUid: uid })}
                options={buildRequestPickerOptions(availableRequests, token)}
              />
            </Tooltip>
          </span>
        </CardField>
        <span className="oh-wf-check">
          <Checkbox
            data-testid={`wf-step-${index}-run-scripts`}
            checked={step.runScripts === true}
            onChange={(e) => setRunScripts(e.target.checked)}
          >
            {scriptsLabel}
          </Checkbox>
          <InfoTrigger
            content={{ title: scriptsLabel, summary: t('workbench.editors.live.sections.scriptsTooltip') }}
          />
        </span>
      </div>
    </WorkflowCard>
  );
};

interface CapturesProps {
  step: DraftCallStep;
  index: number;
  onChange: (next: DraftCallStep) => void;
  /** The steps that read a capture, by its name. */
  readersOf: (captureName: string) => readonly string[];
  /** The values the captures last held, by name. */
  lastValues: Readonly<Record<string, string>>;
}

export const CallStepCaptures: React.FC<CapturesProps> = ({ step, index, onChange, readersOf, lastValues }) => (
  <StepCapturesEditor
    index={index}
    captures={step.captures}
    onChange={(captures) => onChange({ ...step, captures })}
    newCapture={(name) => newDraftCapture(name, { kind: 'whole-body' })}
    renderExposure={(capture, rowIndex, update) => (
      <CaptureExposure capture={capture} rowIndex={rowIndex} onChange={update} />
    )}
    readersOf={readersOf}
    lastValues={lastValues}
  />
);
