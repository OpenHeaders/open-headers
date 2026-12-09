/**
 * A workflow's Stop (the workflow runs plan, Decisions log, S45): the
 * request editors' own — the solid button in the error red one notch
 * darker, a 9 px square, the word. It stands where a Run stood while a
 * run a person started goes, and holds that Run's width so nothing
 * beside it moves.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, ConfigProvider, theme } from 'antd';
import type React from 'react';

/**
 * What a two-faced button's word wears to hold the width of its other
 * face's word. A Run and its Stop carry marks of two widths, so each
 * names its face; two faces whose marks are one width are `even`.
 */
export function heldLabel(face: 'run' | 'stop' | 'even', other: string): { className: string; 'data-other': string } {
  return {
    className: face === 'even' ? 'oh-wf-held-label' : `oh-wf-held-label oh-wf-held-label--${face}`,
    'data-other': other,
  };
}

interface Props {
  testId: string;
  /** Off between a press of Stop and the run's end. */
  disabled: boolean;
  onStop: () => void;
  /** The word of the Run this Stop stands in for. */
  runWord: string;
}

const WorkflowStopButton: React.FC<Props> = ({ testId, disabled, onStop, runWord }) => {
  const t = useT();
  const { token } = theme.useToken();
  return (
    <ConfigProvider theme={{ token: { colorError: token.colorErrorActive } }}>
      <Button
        type="primary"
        danger
        size="small"
        data-testid={testId}
        disabled={disabled}
        onClick={onStop}
      >
        <span {...heldLabel('stop', runWord)}>
          <span className="oh-wf-stop-face">
            <span aria-hidden="true" className="oh-wf-stop-square" />
            {t('workbench.editors.live.workflow.stop')}
          </span>
        </span>
      </Button>
    </ConfigProvider>
  );
};

export default WorkflowStopButton;
