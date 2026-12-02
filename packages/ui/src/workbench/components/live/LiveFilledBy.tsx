/**
 * "Filled by: ↻ <workflow> →" — the row that names the workflow behind a
 * `{{live.…}}` reference. The name opens the workflow where the surface
 * holds workflow tabs, and is plain text where it holds none.
 */

import type { LiveWorkflow } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { theme } from 'antd';
import type React from 'react';
import { useWorkflowOpeners } from '../../hooks/WorkflowOpenersContext';
import { scopeBadge } from '../shared/scope-colors';

interface LiveFilledByProps {
  workflow: LiveWorkflow;
  /** The step whose capture fills the reference. */
  stepId: string;
  /** After the workflow is opened: a popover closes itself. */
  onOpened?: () => void;
  style?: React.CSSProperties;
}

export function LiveFilledBy({ workflow, stepId, onOpened, style }: LiveFilledByProps) {
  const t = useT();
  const { token } = theme.useToken();
  const openers = useWorkflowOpeners();
  const name: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 5 };
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        flexWrap: 'wrap',
        fontSize: 11,
        color: token.colorTextSecondary,
        ...style,
      }}
    >
      <span>{t('shared.templateInput.live.filledBy')}</span>
      {openers !== null ? (
        <button
          type="button"
          data-testid="oh-live-reference-workflow"
          onClick={() => {
            openers.open(workflow.uid, workflow.name);
            onOpened?.();
          }}
          style={{
            ...name,
            padding: 0,
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            color: token.colorLink,
            fontSize: 11,
          }}
        >
          {scopeBadge('live', 14)}
          {workflow.name} →
        </button>
      ) : (
        <span data-testid="oh-live-reference-workflow" style={{ ...name, color: token.colorText }}>
          {scopeBadge('live', 14)}
          {workflow.name}
        </span>
      )}
      <span style={{ color: token.colorTextTertiary }}>{t('shared.templateInput.live.step', { id: stepId })}</span>
    </span>
  );
}
