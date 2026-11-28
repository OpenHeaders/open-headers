/**
 * WorkflowStepHeader — the head of a step's panel, one row (the workflow
 * runs plan, Decisions log, S39): the tabs of the panel's pages — a tab
 * whose card holds an error wears a dot — and at the row's end what is
 * done to the step as a whole: a copy of it, its removal, and the close
 * that hands the panel back to the workflow. Under the row, only where
 * there is one, the issues no field of the panel owns.
 *
 * The step's name and its kind are fields of its Setup
 * (`StepIdentityCard`). A step of an action the model does not know has
 * no tabs: its row shows its name and its raw action in their place, and
 * takes no edit.
 */

import { CloseOutlined, CopyOutlined, DeleteOutlined } from '@ant-design/icons';
import { type DraftStep, isKnownStep, type StructuralError } from '@openheaders/core/live';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Tooltip } from 'antd';
import type React from 'react';
import { KindTag } from './StepTags';
import { isListedUnderHead, STEP_TAB_WORD, type StepTab, stepTabsOf, tabsWithErrors } from './step-tabs';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

interface Props {
  step: DraftStep;
  index: number;
  totalSteps: number;
  /** The workflow is read-only here: the head offers the close and nothing else. */
  readOnly?: boolean;
  /** The step's errors, from the validators. */
  errors?: readonly StructuralError[];
  /** The open page of the panel — absent, the head has no tabs. */
  tab?: StepTab;
  onTabChange?: (tab: StepTab) => void;
  onDuplicate?: () => void;
  onRemove?: () => void;
  onClose?: () => void;
}

const WorkflowStepHeader: React.FC<Props> = ({
  step,
  index,
  totalSteps,
  readOnly = false,
  errors = [],
  tab,
  onTabChange,
  onDuplicate,
  onRemove,
  onClose,
}) => {
  const t = useT();
  const rawAction = isKnownStep(step) ? undefined : step.action;
  const known = rawAction === undefined;
  const issues = errors.filter(isListedUnderHead);
  const shownTab = known ? tab : undefined;
  const errorTabs = tabsWithErrors(errors, step);
  const duplicate = t('workbench.editors.live.panel.duplicate');
  const remove = t('workbench.editors.live.panel.delete');

  return (
    <div className={shownTab !== undefined ? 'oh-wf-step-head oh-wf-step-head--tabs' : 'oh-wf-step-head'}>
      <div className="oh-wf-step-head-row">
        {shownTab !== undefined ? (
          <div className="oh-wf-tabs" role="tablist" data-testid="wf-step-tabs">
            {stepTabsOf(step).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                className="oh-wf-tab"
                aria-selected={shownTab === id}
                data-testid={`wf-step-tab-${id}`}
                data-error={errorTabs.has(id) ? 'true' : undefined}
                onClick={() => onTabChange?.(id)}
              >
                {t(STEP_TAB_WORD[id])}
                {errorTabs.has(id) && <span className="oh-wf-tab-dot" aria-hidden="true" />}
              </button>
            ))}
          </div>
        ) : (
          <div className="oh-wf-step-head-id">
            <b className="oh-wf-quiet">{step.id}</b>
            {rawAction !== undefined && (
              <KindTag size="panel">
                <span style={{ fontFamily: MONO }}>{rawAction}</span>
              </KindTag>
            )}
          </div>
        )}
        <div className="oh-wf-step-acts">
          {known && (
            <>
              <Tooltip title={duplicate}>
                <Button
                  type="text"
                  data-testid="wf-step-duplicate"
                  aria-label={duplicate}
                  icon={<CopyOutlined />}
                  disabled={readOnly}
                  onClick={onDuplicate}
                />
              </Tooltip>
              <Tooltip title={remove}>
                <Button
                  type="text"
                  danger
                  data-testid="wf-step-delete"
                  aria-label={remove}
                  icon={<DeleteOutlined />}
                  disabled={readOnly || totalSteps <= 1}
                  onClick={onRemove}
                />
              </Tooltip>
            </>
          )}
          <Button
            type="text"
            data-testid="wf-panel-close"
            aria-label={t('workbench.editors.live.panel.closeStep')}
            icon={<CloseOutlined />}
            onClick={onClose}
          />
        </div>
      </div>
      {issues.length > 0 && (
        <div className="oh-wf-step-issues" data-testid={`wf-step-${index}-issues`}>
          {issues.map((error) => (
            <div key={`${error.issue}:${error.message}`}>{error.message}</div>
          ))}
        </div>
      )}
    </div>
  );
};

export default WorkflowStepHeader;
