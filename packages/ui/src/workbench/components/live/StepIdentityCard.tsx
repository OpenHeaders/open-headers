/**
 * StepIdentityCard — the first card of a step's Setup (the workflow runs
 * plan, Decisions log, S39): the step's name and its kind, side by side.
 *
 * The name is the step's id: `{{step.<id>.<capture>}}` references name a
 * step by it. The kind is the picker of the step's action (the workflow
 * runs plan, Decisions log, S16 and S20); Foreach and Composite stay the
 * show-but-disable catalog entries.
 */

import type { DraftKnownStep, StructuralError } from '@openheaders/core/live';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { LIVE_WORKFLOW_FIELD } from '@openheaders/ui/shared/awareness/live-paths';
import { Input, type InputRef, Select, Tooltip } from 'antd';
import type React from 'react';
import { useEffect, useRef } from 'react';
import { STEP_ACTIONS, type StepAction, stepActionOf } from './step-action';
import { STEP_KIND_WORD } from './step-facts';
import { CardField } from './WorkflowCard';

interface Props {
  step: DraftKnownStep;
  index: number;
  /** The picker offers Listen, Send and Wait. A step that already is one keeps its own. */
  sessionAuthoring?: boolean;
  /** The step's errors, from the validators. */
  errors?: readonly StructuralError[];
  /** The step's rename was asked for: the name takes focus with its text selected, and `onNameFocused` says it has. */
  focusName?: boolean;
  onNameFocused?: () => void;
  onChange: (next: DraftKnownStep) => void;
  /** The picker took another action — the owner rebuilds the step under it. */
  onActionChange: (action: StepAction) => void;
}

const StepIdentityCard: React.FC<Props> = ({
  step,
  index,
  sessionAuthoring = false,
  errors = [],
  focusName = false,
  onNameFocused,
  onChange,
  onActionChange,
}) => {
  const t = useT();
  const nameRef = useRef<InputRef>(null);
  useEffect(() => {
    if (!focusName) return;
    nameRef.current?.focus({ cursor: 'all' });
    onNameFocused?.();
  }, [focusName, onNameFocused]);
  const action = stepActionOf(step);
  const offeredActions = STEP_ACTIONS.filter((each) => each === 'call' || each === action || sessionAuthoring);
  const nameError = errors.find((error) => error.issue === 'duplicate-step-id');
  const name = t('workbench.editors.live.panel.stepName');
  const kind = t('workbench.editors.live.panel.stepKind');

  return (
    <section className="oh-wf-card" data-testid={`wf-step-${index}-name-kind`}>
      <div className="oh-wf-card-body oh-wf-field-grid">
        <CardField label={name}>
          <span data-field-path={LIVE_WORKFLOW_FIELD.step(index, 'id')} style={{ display: 'contents' }}>
            <Tooltip open={nameError ? undefined : false} title={nameError?.message}>
              <Input
                ref={nameRef}
                className="oh-wf-step-name"
                aria-label={name}
                value={step.id}
                status={nameError ? 'error' : undefined}
                onChange={(e) => onChange({ ...step, id: e.target.value })}
              />
            </Tooltip>
          </span>
        </CardField>
        <CardField label={kind}>
          <Tooltip title={t('workbench.editors.live.step.typeTooltip')}>
            <Select<StepAction | 'foreach' | 'composite'>
              popupMatchSelectWidth={false}
              aria-label={kind}
              data-testid={`wf-step-${index}-action`}
              value={action}
              options={[
                ...offeredActions.map((each) => ({ value: each, label: t(STEP_KIND_WORD[each]) })),
                { value: 'foreach', label: t('workbench.editors.live.step.typeForeach'), disabled: true },
                { value: 'composite', label: t('workbench.editors.live.step.typeComposite'), disabled: true },
              ]}
              onChange={(next) => {
                if (next !== 'foreach' && next !== 'composite') onActionChange(next);
              }}
            />
          </Tooltip>
        </CardField>
      </div>
    </section>
  );
};

export default StepIdentityCard;
